"use client";
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import Link from "next/link";
import { LogOut, Pencil } from "lucide-react";
import { usePathname } from "next/navigation";
import { CONTENT_STORAGE_KEY, defaultContent, migrateSiteContent, type FontFamilyKey, type MediaAsset, type SiteContent } from "@/data/site-content";

type SiteContentContextValue = {
  content: SiteContent;
  setContent: (content: SiteContent | ((current: SiteContent) => SiteContent)) => void;
  saveContent: () => boolean;
  importContent: (content: SiteContent) => boolean;
  cancelChanges: () => boolean;
  restoreContent: () => boolean;
  addAsset: (file: File) => Promise<string>;
  dirty: boolean;
  editMode: boolean;
  unlockNotice: string;
  activateEditMode: (notice?: string) => void;
  exitEditMode: () => void;
};
const SiteContentContext = createContext<SiteContentContextValue | null>(null);
const EDIT_MODE_SESSION_KEY = "pink-noise-edit-mode-session";
const SECRET_SEQUENCE = "minsung is real";
const FONT_VARIABLES: Record<FontFamilyKey, string> = {
  syne: "--font-syne-next",
  oswald: "--font-oswald-next",
  halant: "--font-halant-next",
  nunito: "--font-nunito-sans-next",
};

export function SiteContentProvider({ children }: { children: ReactNode }) {
  const [content, setContentState] = useState(() => migrateSiteContent(defaultContent) || defaultContent);
  const [dirty, setDirty] = useState(false);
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
  useEffect(() => {
    try {
      const raw = window.localStorage.getItem(CONTENT_STORAGE_KEY);
      if (raw) {
        const parsed: unknown = JSON.parse(raw);
        // Hydrate the external localStorage snapshot after static HTML has mounted.
        const migrated = migrateSiteContent(parsed);
        // eslint-disable-next-line react-hooks/set-state-in-effect
        if (migrated) setContentState(migrated);
      }
    } catch { /* Keep the bundled content when storage is unavailable or invalid. */ }
  }, []);
  const setContent = useCallback((next: SiteContent | ((current: SiteContent) => SiteContent)) => { setContentState(next); setDirty(true); }, []);
  const saveContent = useCallback(() => {
    try { window.localStorage.setItem(CONTENT_STORAGE_KEY, JSON.stringify(content)); setDirty(false); return true; }
    catch { return false; }
  }, [content]);
  const importContent = useCallback((next: SiteContent) => {
    try { window.localStorage.setItem(CONTENT_STORAGE_KEY, JSON.stringify(next)); setContentState(next); setDirty(false); return true; }
    catch { return false; }
  }, []);
  const cancelChanges = useCallback(() => {
    try {
      const raw = window.localStorage.getItem(CONTENT_STORAGE_KEY);
      const saved = raw ? migrateSiteContent(JSON.parse(raw)) : migrateSiteContent(defaultContent);
      setContentState(saved || defaultContent); setDirty(false); return true;
    } catch { return false; }
  }, []);
  const restoreContent = useCallback(() => {
    try { window.localStorage.removeItem(CONTENT_STORAGE_KEY); setContentState(migrateSiteContent(defaultContent) || defaultContent); setDirty(false); return true; }
    catch { return false; }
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
  const value = useMemo(() => ({ content, setContent, saveContent, importContent, cancelChanges, restoreContent, addAsset, dirty, editMode, unlockNotice, activateEditMode, exitEditMode }), [content, setContent, saveContent, importContent, cancelChanges, restoreContent, addAsset, dirty, editMode, unlockNotice, activateEditMode, exitEditMode]);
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
