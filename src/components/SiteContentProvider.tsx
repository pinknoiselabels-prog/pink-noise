"use client";
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import Link from "next/link";
import { LogOut, Pencil } from "lucide-react";
import { usePathname } from "next/navigation";
import { CONTENT_STORAGE_KEY, defaultContent, migrateSiteContent, type FontFamilyKey, type MediaAsset, type SiteContent } from "@/data/site-content";

type SiteContentContextValue = {
  content: SiteContent;
  setContent: (content: SiteContent | ((current: SiteContent) => SiteContent)) => void;
  saveContent: (password: string) => Promise<ContentSaveResult>;
  saveLocalDraft: () => boolean;
  importContent: (content: SiteContent) => boolean;
  cancelChanges: () => boolean;
  restoreContent: () => boolean;
  loadLocalDraft: () => boolean;
  refreshSharedContent: (force?: boolean, password?: string) => Promise<ContentRefreshResult>;
  addAsset: (file: File) => Promise<string>;
  dirty: boolean;
  syncStatus: ContentSyncStatus;
  lastSyncedAt: string;
  sharedRevision: string | null;
  localDraftAvailable: boolean;
  editMode: boolean;
  unlockNotice: string;
  activateEditMode: (notice?: string) => void;
  exitEditMode: () => void;
};
export type ContentSyncStatus = "loading" | "synced" | "saving" | "offline" | "error" | "unconfigured" | "conflict";
export type ContentSaveResult = { ok: boolean; status: ContentSyncStatus; message: string };
export type ContentRefreshResult = { ok: boolean; status: ContentSyncStatus; message: string };
const SiteContentContext = createContext<SiteContentContextValue | null>(null);
const EDIT_MODE_SESSION_KEY = "pink-noise-edit-mode-session";
const LOCAL_RECOVERY_STORAGE_KEY = `${CONTENT_STORAGE_KEY}-recovery`;
const SECRET_SEQUENCE = "minsung is real";
const FONT_VARIABLES: Record<FontFamilyKey, string> = {
  syne: "--font-syne-next",
  oswald: "--font-oswald-next",
  halant: "--font-halant-next",
  nunito: "--font-nunito-sans-next",
};

export function SiteContentProvider({ children, initialContent }: { children: ReactNode; initialContent?: SiteContent | null }) {
  const [content, setContentState] = useState(() => migrateSiteContent(initialContent || defaultContent) || defaultContent);
  const [dirty, setDirty] = useState(false);
  const [syncStatus, setSyncStatus] = useState<ContentSyncStatus>("loading");
  const [lastSyncedAt, setLastSyncedAt] = useState("");
  const [sharedRevision, setSharedRevision] = useState<string | null>(null);
  const [localDraftAvailable, setLocalDraftAvailable] = useState(false);
  const sharedSnapshotRef = useRef<SiteContent | null>(null);
  const revisionRef = useRef<string | null>(null);
  const adminFullLoadedRef = useRef(false);
  const explicitDraftRef = useRef(false);
  const [editMode, setEditMode] = useState(false);
  const [unlockNotice, setUnlockNotice] = useState("");
  const editModeRef = useRef(false);
  const noticeTimer = useRef<number | null>(null);
  const activateEditMode = useCallback((notice = "Secret mode unlocked") => {
    if (editModeRef.current) return;
    editModeRef.current = true;
    setEditMode(true);
    setUnlockNotice(notice);
    try { window.sessionStorage.setItem(EDIT_MODE_SESSION_KEY, "1"); } catch { /* Keep the mode for the current mounted session. */ }
    if (noticeTimer.current) window.clearTimeout(noticeTimer.current);
    noticeTimer.current = window.setTimeout(() => { setUnlockNotice(""); noticeTimer.current = null; }, 2600);
  }, []);
  const exitEditMode = useCallback(() => {
    editModeRef.current = false;
    setEditMode(false);
    setUnlockNotice("");
    try { window.sessionStorage.removeItem(EDIT_MODE_SESSION_KEY); } catch { /* The in-memory mode is still disabled. */ }
    if (noticeTimer.current) { window.clearTimeout(noticeTimer.current); noticeTimer.current = null; }
  }, []);

  useEffect(() => {
    try {
      if (window.sessionStorage.getItem(EDIT_MODE_SESSION_KEY) === "1") {
        editModeRef.current = true;
        // eslint-disable-next-line react-hooks/set-state-in-effect
        setEditMode(true);
      }
    } catch { /* Session persistence is optional; the keyboard code still works. */ }
    let sequence = "";
    const onKeyDown = (event: KeyboardEvent) => {
      const target = event.target;
      if (target instanceof Element && target.closest("input, textarea, select, form, [contenteditable]:not([contenteditable='false']), [role='textbox'], [role='searchbox'], [role='combobox'], [role='search'], [data-editing-surface], .admin-root")) {
        sequence = "";
        return;
      }
      if (event.isComposing || event.key === "Dead") { sequence = ""; return; }
      if (event.ctrlKey || event.altKey || event.metaKey) { sequence = ""; return; }
      if (["Shift", "Control", "Alt", "Meta", "CapsLock"].includes(event.key)) return;
      // `key` preserves the typed character and layout; use `code` only if the browser cannot identify it.
      const physicalFallback = event.code === "Space" ? " " : /^Key[A-Z]$/.test(event.code) ? event.code.slice(3).toLowerCase() : "";
      const character = event.key.length === 1 ? event.key : event.key === "Unidentified" ? physicalFallback : "";
      if (!character) { sequence = ""; return; }

      sequence += character.toLowerCase();
      while (sequence && !SECRET_SEQUENCE.startsWith(sequence)) sequence = sequence.slice(1);
      if (sequence === SECRET_SEQUENCE) {
        sequence = "";
        activateEditMode();
      }
    };
    window.addEventListener("keydown", onKeyDown, true);
    return () => {
      window.removeEventListener("keydown", onKeyDown, true);
      if (noticeTimer.current) window.clearTimeout(noticeTimer.current);
    };
  }, [activateEditMode]);
  useEffect(() => {
    document.documentElement.classList.toggle("is-edit-mode", editMode);
    return () => document.documentElement.classList.remove("is-edit-mode");
  }, [editMode]);
  useEffect(() => {
    const root = document.documentElement;
    const display = content.typography?.display || "oswald";
    const body = content.typography?.body || "nunito";
    root.style.setProperty("--font-display", `var(${FONT_VARIABLES[display]})`);
    root.style.setProperty("--font-body", `var(${FONT_VARIABLES[body]})`);
  }, [content.typography]);
  const refreshSharedContent = useCallback(async (force = false, password = ""): Promise<ContentRefreshResult> => {
    if (adminFullLoadedRef.current && !password) return { ok: true, status: "synced", message: "The complete shared admin snapshot is already loaded." };
    try {
      const response = await fetch(password ? "/api/content?scope=admin" : "/api/content", {
        cache: "no-store",
        headers: password ? { "x-pn-admin-password": password } : undefined,
      });
      if (response.status === 404) {
        setSyncStatus("offline");
        return { ok: false, status: "offline", message: "No shared content has been saved yet." };
      }
      if (response.status === 503) {
        const body = await response.json().catch(() => null) as { missing?: string[] } | null;
        const message = body?.missing?.length ? `Sync is not configured: ${body.missing.join(", ")}.` : "Shared storage is not configured yet.";
        setSyncStatus("unconfigured");
        return { ok: false, status: "unconfigured", message };
      }
      if (!response.ok) throw new Error("Unable to retrieve shared content.");
      const result = await response.json() as { content?: unknown; revision?: string; updatedAt?: string };
      const latest = migrateSiteContent(result.content);
      if (!latest || !result.revision || !result.updatedAt) throw new Error("Shared content has an invalid format.");
      if (dirty && !force && result.revision !== revisionRef.current) {
        setSyncStatus("conflict");
        return { ok: false, status: "conflict", message: "Shared content changed while this browser has unsaved edits." };
      }
      sharedSnapshotRef.current = latest;
      if (password) adminFullLoadedRef.current = true;
      revisionRef.current = result.revision;
      setSharedRevision(result.revision);
      setLastSyncedAt(result.updatedAt);
      if (!dirty || force) {
        setContentState(latest);
        setDirty(false);
        try {
          const localRaw = window.localStorage.getItem(LOCAL_RECOVERY_STORAGE_KEY) || window.localStorage.getItem(CONTENT_STORAGE_KEY);
          const local = localRaw ? migrateSiteContent(JSON.parse(localRaw)) : null;
          setLocalDraftAvailable(!!local && JSON.stringify(local) !== JSON.stringify(latest));
        } catch { setLocalDraftAvailable(false); }
      }
      setSyncStatus("synced");
      return { ok: true, status: "synced", message: "Latest shared content loaded." };
    } catch {
      setSyncStatus("offline");
      return { ok: false, status: "offline", message: "Shared content could not be reached. The local draft is preserved." };
    }
  }, [dirty]);

  useEffect(() => {
    let active = true;
    let localDraft: SiteContent | null = null;
    try {
      const raw = window.localStorage.getItem(LOCAL_RECOVERY_STORAGE_KEY) || window.localStorage.getItem(CONTENT_STORAGE_KEY);
      localDraft = raw ? migrateSiteContent(JSON.parse(raw)) : null;
      setLocalDraftAvailable(!!localDraft);
    } catch { /* Keep bundled content if there is no recoverable local draft. */ }
    if (new URLSearchParams(window.location.search).get("preview") === "local") {
      if (localDraft) setContentState(localDraft);
      setSyncStatus("offline");
      return () => { active = false; };
    }
    void fetch("/api/content", { cache: "no-store" }).then(async (response) => {
      if (!active) return;
      if (!response.ok) {
        if (response.status === 503) setSyncStatus("unconfigured");
        else if (response.status === 404) setSyncStatus("offline");
        else setSyncStatus("error");
        return;
      }
      const result = await response.json() as { content?: unknown; revision?: string; updatedAt?: string };
      const latest = migrateSiteContent(result.content);
      if (!active || !latest || !result.revision || !result.updatedAt) return;
      sharedSnapshotRef.current = latest;
      adminFullLoadedRef.current = false;
      revisionRef.current = result.revision;
      setSharedRevision(result.revision);
      setLastSyncedAt(result.updatedAt);
      setContentState(latest);
      setDirty(false);
      try {
        const raw = window.localStorage.getItem(LOCAL_RECOVERY_STORAGE_KEY) || window.localStorage.getItem(CONTENT_STORAGE_KEY);
        const local = raw ? migrateSiteContent(JSON.parse(raw)) : null;
        setLocalDraftAvailable(!!local && JSON.stringify(local) !== JSON.stringify(latest));
      } catch { setLocalDraftAvailable(false); }
      setSyncStatus("synced");
    }).catch(() => { if (active) setSyncStatus("offline"); });
    return () => { active = false; };
  }, []);

  useEffect(() => {
    if (syncStatus === "unconfigured" || new URLSearchParams(window.location.search).get("preview") === "local") return;
    const refresh = () => { if (!document.hidden && !dirty) void refreshSharedContent(); };
    const timer = window.setInterval(refresh, 20_000);
    window.addEventListener("focus", refresh);
    document.addEventListener("visibilitychange", refresh);
    return () => { window.clearInterval(timer); window.removeEventListener("focus", refresh); document.removeEventListener("visibilitychange", refresh); };
  }, [dirty, refreshSharedContent, syncStatus]);
  const setContent = useCallback((next: SiteContent | ((current: SiteContent) => SiteContent)) => { setContentState(next); setDirty(true); }, []);
  const saveContent = useCallback(async (password: string): Promise<ContentSaveResult> => {
    if (!dirty) return { ok: false, status: syncStatus, message: sharedRevision ? "There are no unsaved edits to synchronize." : "Import the saved PC draft before creating the first shared version." };
    if (syncStatus === "loading") return { ok: false, status: "loading", message: "Wait for the current shared revision to load before saving." };
    if (!sharedRevision && !explicitDraftRef.current) {
      setSyncStatus("error");
      return { ok: false, status: "error", message: "Recover this PC's saved draft or import its JSON before creating the first shared version." };
    }
    if (sharedRevision && !adminFullLoadedRef.current) {
      setSyncStatus("error");
      return { ok: false, status: "error", message: "Load the complete shared content with the admin password before saving, so hidden drafts are not replaced." };
    }
    try { window.localStorage.setItem(LOCAL_RECOVERY_STORAGE_KEY, JSON.stringify(content)); } catch { /* still attempt shared save */ }
    if (!password) { setSyncStatus("error"); return { ok: false, status: "error", message: "Enter the Cloudflare admin password to save shared content." }; }
    setSyncStatus("saving");
    try {
      const response = await fetch("/api/content", {
        method: "POST",
        headers: { "content-type": "application/json", "x-pn-admin-password": password },
        body: JSON.stringify({ content, baseRevision: revisionRef.current }),
      });
      const result = await response.json() as { revision?: string; updatedAt?: string; error?: string; current?: { revision?: string } | null; missing?: string[] };
      if (response.status === 409) {
        setSyncStatus("conflict");
        return { ok: false, status: "conflict", message: "Shared content changed on another device. Load the latest shared version before saving again." };
      }
      if (response.status === 401) {
        setSyncStatus("error");
        return { ok: false, status: "error", message: "The admin password was rejected. The local draft is preserved." };
      }
      if (response.status === 503) {
        setSyncStatus("unconfigured");
        return { ok: false, status: "unconfigured", message: result.missing?.length ? `Sync is not configured: ${result.missing.join(", ")}. The local draft is preserved.` : "Shared storage is unavailable. The local draft is preserved." };
      }
      if (!response.ok || !result.revision || !result.updatedAt) throw new Error("Shared save failed.");
      revisionRef.current = result.revision;
      setSharedRevision(result.revision);
      setLastSyncedAt(result.updatedAt);
      sharedSnapshotRef.current = content;
      adminFullLoadedRef.current = true;
      explicitDraftRef.current = true;
      setLocalDraftAvailable(false);
      setDirty(false);
      setSyncStatus("synced");
      return { ok: true, status: "synced", message: "Content synchronized across devices." };
    } catch {
      setSyncStatus("offline");
      return { ok: false, status: "offline", message: "Connection failed. The local draft is preserved but not synchronized." };
    }
  }, [content, dirty, sharedRevision, syncStatus]);
  const saveLocalDraft = useCallback(() => {
    try {
      window.localStorage.setItem(LOCAL_RECOVERY_STORAGE_KEY, JSON.stringify(content));
      setLocalDraftAvailable(true);
      setDirty(false);
      return true;
    } catch { return false; }
  }, [content]);
  const importContent = useCallback((next: SiteContent) => { explicitDraftRef.current = true; setContentState(next); setDirty(true); return true; }, []);
  const cancelChanges = useCallback(() => {
    try {
      if (sharedSnapshotRef.current) { setContentState(sharedSnapshotRef.current); setDirty(false); setSyncStatus("synced"); return true; }
      const raw = window.localStorage.getItem(LOCAL_RECOVERY_STORAGE_KEY) || window.localStorage.getItem(CONTENT_STORAGE_KEY);
      const saved = raw ? migrateSiteContent(JSON.parse(raw)) : migrateSiteContent(defaultContent);
      setContentState(saved || defaultContent); setDirty(false); return true;
    } catch { return false; }
  }, []);
  const restoreContent = useCallback(() => {
    if (sharedSnapshotRef.current) return false;
    explicitDraftRef.current = false;
    setContentState(migrateSiteContent(defaultContent) || defaultContent);
    setDirty(true);
    return true;
  }, []);
  const loadLocalDraft = useCallback(() => {
    try {
      const raw = window.localStorage.getItem(LOCAL_RECOVERY_STORAGE_KEY) || window.localStorage.getItem(CONTENT_STORAGE_KEY);
      const saved = raw ? migrateSiteContent(JSON.parse(raw)) : null;
      if (!saved) return false;
      explicitDraftRef.current = true;
      setContentState(saved);
      setDirty(true);
      return true;
    } catch { return false; }
  }, []);
  const addAsset = useCallback((file: File) => new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const id = typeof crypto !== "undefined" && "randomUUID" in crypto ? crypto.randomUUID() : `${Date.now()}-${Math.random().toString(36).slice(2)}`;
      const asset: MediaAsset = { id, name: file.name, mimeType: file.type || "application/octet-stream", dataUrl: String(reader.result) };
      setContentState((current) => ({ ...current, assets: [...current.assets, asset] })); setDirty(true); resolve(`asset://${id}`);
    };
    reader.onerror = () => reject(new Error("No se pudo leer el archivo."));
    reader.readAsDataURL(file);
  }), []);
  const value = useMemo(() => ({ content, setContent, saveContent, saveLocalDraft, importContent, cancelChanges, restoreContent, loadLocalDraft, refreshSharedContent, addAsset, dirty, syncStatus, lastSyncedAt, sharedRevision, localDraftAvailable, editMode, unlockNotice, activateEditMode, exitEditMode }), [content, setContent, saveContent, saveLocalDraft, importContent, cancelChanges, restoreContent, loadLocalDraft, refreshSharedContent, addAsset, dirty, syncStatus, lastSyncedAt, sharedRevision, localDraftAvailable, editMode, unlockNotice, activateEditMode, exitEditMode]);
  return <SiteContentContext.Provider value={value}>{children}<EditModeChrome/></SiteContentContext.Provider>;
}
export function useSiteContent() {
  const context = useContext(SiteContentContext);
  if (!context) throw new Error("useSiteContent must be used inside SiteContentProvider");
  return context;
}

function EditModeChrome() {
  const { editMode, unlockNotice, exitEditMode } = useSiteContent();
  const pathname = usePathname() || "";
  const isAdmin = pathname.split("/").includes("admin");
  return <>
    {unlockNotice && <div className="secret-unlock-toast" role="status" aria-live="polite">{unlockNotice}</div>}
    {editMode && !isAdmin && <aside className="site-edit-toolbar" aria-label="PINK NOISE edit mode">
      <span><Pencil size={14}/> EDIT MODE</span>
      <Link href="/admin/">Open admin</Link>
      <button type="button" onClick={exitEditMode}><LogOut size={14}/> Exit</button>
    </aside>}
  </>;
}
