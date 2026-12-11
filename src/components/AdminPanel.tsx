"use client";
import { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import Image from "next/image";
import { useRouter } from "next/navigation";
import { CloudUpload, Download, Eye, ImagePlus, LogOut, RotateCcw, Save, Upload, X } from "lucide-react";
import { CONTENT_STORAGE_KEY, migrateSiteContent, resolveMedia, type ArtistEntry, type AuditionEntry, type FontFamilyKey, type LocalizedText, type ManagementEntry, type NewsEntry, type ProjectEntry, type ProjectProgressStatus, type ReleaseEntry, type SiteContent } from "@/data/site-content";
import type { Locale } from "@/i18n/config";
import { useSiteContent } from "./SiteContentProvider";
import { ArtistCollectionEditor } from "./ArtistEditor";
import { AuditionAdminEditor } from "./AuditionAdminEditor";

type Tab = "dashboard" | "texts" | "brand" | "artists" | "releases" | "management" | "news" | "projects" | "auditions" | "contact" | "featured";
type CollectionItem = ArtistEntry | NewsEntry | ProjectEntry | AuditionEntry;
const tabLabels: Record<Tab, Record<Locale, string>> = {
  dashboard: { es: "Resumen", en: "Dashboard" }, texts: { es: "Páginas", en: "Pages" }, brand: { es: "Identidad", en: "Brand" }, artists: { es: "Artistas", en: "Artists" }, releases: { es: "Lanzamientos", en: "Releases" }, management: { es: "Dirección", en: "Management" }, news: { es: "Noticias", en: "News" }, projects: { es: "Proyectos", en: "Projects" }, auditions: { es: "Audiciones", en: "Auditions" }, contact: { es: "Contacto", en: "Contact" }, featured: { es: "Destacados", en: "Featured" },
};
const groups = ["home", "about", "artists", "news", "auditions", "projects", "contact", "nav", "general"] as const;
type TextGroup = (typeof groups)[number];
const groupLabels: Record<TextGroup, Record<Locale, string>> = {
  home: { es: "Inicio", en: "Home" }, about: { es: "Nosotros", en: "About" }, artists: { es: "Artistas", en: "Artists" }, news: { es: "Noticias", en: "News" }, auditions: { es: "Audiciones", en: "Auditions" }, projects: { es: "Proyectos", en: "Projects" }, contact: { es: "Contacto", en: "Contact" }, nav: { es: "Navegación", en: "Navigation" }, general: { es: "Etiquetas generales", en: "General labels" },
};
const fieldLabels: Record<string, Record<Locale, string>> = {
  eyebrow: { es: "Etiqueta superior", en: "Eyebrow" }, headline: { es: "Titular", en: "Headline" }, intro: { es: "Introducción", en: "Introduction" }, introTitle: { es: "Título de presentación", en: "Introduction title" }, introText: { es: "Texto de presentación", en: "Introduction copy" }, discover: { es: "Enlace de presentación", en: "Introduction link" }, auditions: { es: "Audiciones", en: "Auditions" }, explore: { es: "Título de destacados", en: "Featured title" }, announcement: { es: "Anuncio destacado", en: "Featured announcement" }, news: { es: "Noticias", en: "News" }, releases: { es: "Lanzamientos", en: "Releases" }, title: { es: "Título", en: "Title" }, description: { es: "Descripción", en: "Description" }, summary: { es: "Resumen", en: "Summary" }, blocks: { es: "Bloques de contenido", en: "Content blocks" }, footer: { es: "Texto del pie", en: "Footer copy" }, placeholder: { es: "Marcador provisional", en: "Provisional marker" }, more: { es: "Enlace de sección", en: "Section link" }, home: { es: "Inicio", en: "Home" }, history: { es: "Historia", en: "History" }, philosophy: { es: "Filosofía", en: "Philosophy" }, identity: { es: "Identidad", en: "Identity" },
};
const navFieldLabels: Record<string, Record<Locale, string>> = {
  home: { es: "Inicio", en: "Home" }, about: { es: "Nosotros", en: "About" }, artists: { es: "Artistas", en: "Artists" }, news: { es: "Noticias", en: "News" }, auditions: { es: "Audiciones", en: "Auditions" }, projects: { es: "Proyectos", en: "Projects" }, contact: { es: "Contacto", en: "Contact" },
};
const newId = () => typeof crypto !== "undefined" && "randomUUID" in crypto ? crypto.randomUUID() : `${Date.now()}-${Math.random().toString(36).slice(2)}`;
const slugify = (value: string) => value.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
function validateArtistPublishing(artists: ArtistEntry[]) {
  const slugs = new Set<string>();
  for (const artist of artists.filter((entry) => entry.status === "published")) {
    if (!artist.name.es.trim() || !artist.name.en.trim()) return "artist-name";
    if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(artist.slug) || slugs.has(artist.slug)) return "slug";
    slugs.add(artist.slug);
    const urls = new Set<string>();
    for (const social of artist.socials || []) {
      if (social.platform === "custom" && social.url.trim() && !social.label.trim()) return "custom-name";
      if (!social.url.trim()) continue;
      let parsed: URL;
      try { parsed = new URL(social.url); } catch { return "url"; }
      if (parsed.protocol !== "http:" && parsed.protocol !== "https:") return "url";
      const canonical = parsed.href.toLowerCase();
      if (urls.has(canonical)) return "duplicate";
      urls.add(canonical);
    }
  }
  return "";
}
function labelFor(key: string, locale: Locale) { return fieldLabels[key]?.[locale] || navFieldLabels[key]?.[locale] || key.replace(/([A-Z])/g, " $1").replace(/^./, (char) => char.toUpperCase()); }
function changeAtPath<T>(source: T, path: Array<string | number>, value: unknown): T {
  const copy = JSON.parse(JSON.stringify(source)) as Record<string | number, unknown>;
  let current: Record<string | number, unknown> | unknown[] = copy;
  for (const part of path.slice(0, -1)) current = (current as Record<string | number, unknown>)[part] as Record<string | number, unknown> | unknown[];
  (current as Record<string | number, unknown>)[path[path.length - 1]] = value;
  return copy as T;
}

export default function AdminPanel() {
  const { content, setContent, saveContent, importContent, cancelChanges, restoreContent, addAsset, dirty, editMode, exitEditMode } = useSiteContent();
  const router = useRouter();
  const [tab, setTab] = useState<Tab>("dashboard");
  const [locale, setLocale] = useState<Locale>("es");
  const [textGroup, setTextGroup] = useState<TextGroup>("home");
  const [status, setStatus] = useState("");
  const [publisherAvailable, setPublisherAvailable] = useState(false);
  const [publishing, setPublishing] = useState(false);
  const importRef = useRef<HTMLInputElement>(null);
  const imageSource = (reference: string) => resolveMedia(reference, content.assets);
  const [lastChange, setLastChange] = useState("");
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const requestedTab = params.get("tab");
    const requestedLocale = params.get("locale");
    const requestedGroup = params.get("group");
    const frame = window.requestAnimationFrame(() => {
      if (requestedTab && requestedTab in tabLabels) setTab(requestedTab as Tab);
      if (requestedLocale === "es" || requestedLocale === "en") setLocale(requestedLocale);
      if (requestedGroup && (groups as readonly string[]).includes(requestedGroup)) setTextGroup(requestedGroup as TextGroup);
    });
    return () => window.cancelAnimationFrame(frame);
  }, []);
  useEffect(() => {
    const recordId = new URLSearchParams(window.location.search).get("record");
    if (!recordId) return;
    const frame = window.requestAnimationFrame(() => {
      const target = Array.from(document.querySelectorAll<HTMLElement>("[data-record-id]")).find((item) => item.dataset.recordId === recordId);
      target?.scrollIntoView({ behavior: "smooth", block: "center" });
    });
    return () => window.cancelAnimationFrame(frame);
  }, [tab]);
  useEffect(() => {
    if (!new Set(["http://127.0.0.1:3000", "http://localhost:3000"]).has(window.location.origin)) return;
    let active = true;
    const check = () => fetch("http://127.0.0.1:4317/health", { cache: "no-store" })
      .then((response) => response.ok ? response.json() : null)
      .then((result: { ready?: boolean } | null) => { if (active) setPublisherAvailable(result?.ready === true); })
      .catch(() => { if (active) setPublisherAvailable(false); });
    void check();
    const timer = window.setInterval(() => void check(), 4000);
    return () => { active = false; window.clearInterval(timer); };
  }, []);
  const updateContent = (next: SiteContent | ((current: SiteContent) => SiteContent)) => { setContent(next); setLastChange(new Date().toLocaleString(locale === "es" ? "es" : "en", { dateStyle: "short", timeStyle: "short" })); };
  const setTranslation = (path: Array<string | number>, value: string) => updateContent((current) => changeAtPath(current, ["translations", locale, ...path], value));
  const saveDraft = () => {
    if (!dirty) return true;
    let alreadySaved = false;
    try { alreadySaved = window.localStorage.getItem(CONTENT_STORAGE_KEY) !== null; } catch { /* saveContent reports storage errors */ }
    if (alreadySaved && !window.confirm(locale === "es" ? "Ya hay un borrador guardado. ¿Quieres reemplazarlo con estos cambios?" : "A saved draft already exists. Replace it with these changes?")) return false;
    return saveContent();
  };
  const onSave = () => setStatus(saveDraft() ? (locale === "es" ? "Cambios guardados en este navegador." : "Changes saved in this browser.") : (locale === "es" ? "Guardado cancelado o almacenamiento local no disponible." : "Save cancelled or local storage unavailable."));
  const onReset = () => {
    const confirmText = locale === "es" ? "¿Restaurar el contenido original? Se eliminará el borrador guardado en este navegador." : "Restore the original content? The saved draft in this browser will be removed.";
    if (!window.confirm(confirmText)) return;
    setStatus(restoreContent() ? (locale === "es" ? "Contenido original restaurado." : "Original content restored.") : (locale === "es" ? "No se pudo restaurar el contenido." : "Could not restore content."));
  };
  const onCancel = () => {
    if (!dirty) { setStatus(locale === "es" ? "No hay cambios pendientes que cancelar." : "There are no pending changes to cancel."); return; }
    if (!window.confirm(locale === "es" ? "¿Descartar los cambios sin guardar y volver al último borrador guardado?" : "Discard unsaved changes and return to the last saved draft?")) return;
    setStatus(cancelChanges() ? (locale === "es" ? "Cambios pendientes descartados." : "Pending changes discarded.") : (locale === "es" ? "No se pudieron cancelar los cambios." : "Could not cancel changes."));
  };
  const onPublish = async () => {
    if (!publisherAvailable || publishing) return;
    const artistIssue = validateArtistPublishing(content.artists);
    if (artistIssue) {
      const messages: Record<string, Record<Locale, string>> = {
        "artist-name": { es: "Cada artista publicado necesita un nombre artístico en español y en inglés.", en: "Every published artist needs a stage name in both Spanish and English." },
        slug: { es: "Cada artista publicado necesita una ruta (slug) única. Revisa el editor de artistas.", en: "Every published artist needs a unique profile slug. Review the artist editor." },
        "custom-name": { es: "Añade un nombre visible al enlace social personalizado.", en: "Add a display name to the custom social link." },
        url: { es: "Hay una red social con URL inválida. Usa un enlace http:// o https:// válido.", en: "A social link has an invalid URL. Use a valid http:// or https:// link." },
        duplicate: { es: "Hay enlaces sociales duplicados en un perfil.", en: "A profile contains duplicate social URLs." },
      };
      setTab("artists");
      setStatus(messages[artistIssue][locale]);
      return;
    }
    const confirmation = locale === "es"
      ? "Esto crea un commit y envía a main en pinknoiselabels-prog/pink-noise con Git Credential Manager. El envío incorpora el contenido y los recursos al repositorio. Si Cloudflare Workers está conectado a este repositorio, podrá iniciar un despliegue. ¿Confirmas el envío?"
      : "This creates a commit and pushes content and assets to main in pinknoiselabels-prog/pink-noise using Git Credential Manager. If Cloudflare Workers is connected to this repository, it may start a deployment. Confirm push?";
    if (!window.confirm(confirmation)) return;
    setPublishing(true);
    setStatus(locale === "es" ? "Enviando cambios a GitHub…" : "Pushing changes to GitHub…");
    try {
      const response = await fetch("http://127.0.0.1:4317/publish", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ content }),
      });
      const result = await response.json() as { committed?: boolean; pushed?: boolean; message?: string; error?: string };
      if (!response.ok) throw new Error(result.error || "Git publish failed");
      const savedLocally = saveContent();
      const message = result.message || (result.pushed ? (locale === "es" ? "Cambios enviados a GitHub." : "Changes pushed to GitHub.") : (locale === "es" ? "No hay cambios nuevos para enviar." : "There are no new changes to push."));
      setStatus(savedLocally ? message : `${message} ${locale === "es" ? "El borrador no pudo guardarse en este navegador." : "The draft could not be saved in this browser."}`);
      if (result.committed) setLastChange(new Date().toLocaleString(locale === "es" ? "es" : "en", { dateStyle: "short", timeStyle: "short" }));
    } catch (error) {
      setStatus(locale === "es" ? `No se publicó: ${error instanceof Error ? error.message : "error desconocido"}` : `Not published: ${error instanceof Error ? error.message : "unknown error"}`);
    } finally { setPublishing(false); }
  };
  const onExport = () => {
    try {
      const packageFile = { format: "pink-noise-content", schemaVersion: 1, exportedAt: new Date().toISOString(), note: "Media is embedded as original MIME-typed data URLs; references use asset://<id>.", content };
      const blob = new Blob([JSON.stringify(packageFile, null, 2)], { type: "application/json" });
      const url = URL.createObjectURL(blob);
      const anchor = document.createElement("a"); anchor.href = url; anchor.download = "pink-noise-content.json"; anchor.click(); URL.revokeObjectURL(url);
      setStatus(locale === "es" ? `JSON exportado con ${content.assets.length} recurso(s) incluido(s).` : `JSON exported with ${content.assets.length} asset(s) included.`);
    } catch { setStatus(locale === "es" ? "No se pudo exportar el archivo JSON." : "Could not export the JSON file."); }
  };
  const onImport = async (file?: File) => {
    if (!file) return;
    const confirmText = locale === "es" ? "Importar reemplazará el borrador actual de este navegador. ¿Continuar?" : "Importing will replace this browser's current draft. Continue?";
    if (!window.confirm(confirmText)) { if (importRef.current) importRef.current.value = ""; return; }
    try {
      const parsed = JSON.parse(await file.text()) as { content?: unknown } | unknown;
      const value = parsed && typeof parsed === "object" && "content" in parsed ? (parsed as { content: unknown }).content : parsed;
      const migrated = migrateSiteContent(value);
      if (!migrated) throw new Error("Formato no válido");
      if (!importContent(migrated)) throw new Error("No se pudo guardar el contenido importado");
      setStatus(locale === "es" ? `Contenido importado (${migrated.assets.length} recurso(s)).` : `Content imported (${migrated.assets.length} asset(s)).`);
    } catch { setStatus(locale === "es" ? "El JSON no es válido o no corresponde a este formato." : "The JSON is invalid or does not match this format."); }
    if (importRef.current) importRef.current.value = "";
  };
  const onPreview = () => {
    if (dirty && !saveDraft()) { setStatus(locale === "es" ? "No se guardó el borrador; la vista previa no se abrió." : "The draft was not saved; preview was not opened."); return; }
    window.open(`/${locale}/`, "_blank", "noopener,noreferrer");
    setStatus(locale === "es" ? "Vista previa abierta en otra pestaña." : "Preview opened in another tab.");
  };
  const uploadBrand = async (slot: "logo" | "icon", file?: File) => {
    if (!file) return;
    if (!file.type.startsWith("image/")) { setStatus(locale === "es" ? "El archivo debe ser una imagen." : "Choose an image file."); return; }
    try { const reference = await addAsset(file); updateContent((current) => ({ ...current, brand: { ...current.brand, [slot]: reference } })); setStatus(locale === "es" ? "Imagen añadida al borrador; guarda para conservar el cambio." : "Image added to the draft; save to keep the change."); }
    catch { setStatus(locale === "es" ? "No se pudo leer la imagen." : "Could not read the image."); }
  };

  return <main className="admin-root"><header className="admin-topbar"><Link className="admin-mark" href="/es/">PINK NOISE<span>{locale === "es" ? "PANEL LOCAL" : "LOCAL PANEL"}</span></Link><div className="admin-top-actions">{editMode && <span className="admin-secret-label">{locale === "es" ? "MODO SECRETO ACTIVO" : "SECRET MODE ACTIVE"}</span>}<button className="admin-locale" onClick={() => setLocale(locale === "es" ? "en" : "es")}>{locale.toUpperCase()}</button><span className={`admin-dirty${dirty ? " is-dirty" : ""}`}>{dirty ? (locale === "es" ? "Cambios sin guardar" : "Unsaved changes") : (locale === "es" ? "Guardado local" : "Saved locally")}</span><button className="admin-button admin-save" onClick={onSave}><Save size={16}/>{locale === "es" ? "Guardar" : "Save"}</button>{publisherAvailable && <button className="admin-button admin-publish" onClick={() => void onPublish()} disabled={publishing}><CloudUpload size={16}/>{publishing ? (locale === "es" ? "Publicando…" : "Publishing…") : (locale === "es" ? "Enviar a GitHub" : "Push to GitHub")}</button>}{editMode && <button className="admin-button admin-exit" onClick={() => { exitEditMode(); router.push(`/${locale}/`); }}><LogOut size={15}/>{locale === "es" ? "Salir del modo" : "Exit mode"}</button>}</div></header><div className="admin-layout"><aside className="admin-sidebar"><p className="admin-side-label">{locale === "es" ? "CONTENIDO" : "CONTENT"}</p>{(Object.keys(tabLabels) as Tab[]).map((key) => <button className={`admin-tab${tab === key ? " is-active" : ""}`} key={key} onClick={() => setTab(key)}>{tabLabels[key][locale]}</button>)}<div className="admin-sidebar-bottom"><button onClick={onPreview}><Eye size={16}/>{locale === "es" ? "Previsualizar" : "Preview"}</button><button onClick={() => importRef.current?.click()}><Upload size={16}/>{locale === "es" ? "Importar JSON" : "Import JSON"}</button><button onClick={onExport}><Download size={16}/>{locale === "es" ? "Exportar JSON" : "Export JSON"}</button><button onClick={onCancel}><X size={16}/>{locale === "es" ? "Cancelar cambios" : "Discard changes"}</button><button onClick={onReset}><RotateCcw size={16}/>{locale === "es" ? "Restaurar original" : "Restore original"}</button><input ref={importRef} type="file" accept="application/json,.json" hidden onChange={(event) => void onImport(event.target.files?.[0])}/></div></aside><section className="admin-workspace"><div className="admin-page-heading"><div><p className="eyebrow">PINK NOISE / {tabLabels[tab][locale].toUpperCase()}</p><h1>{tabLabels[tab][locale]}</h1></div><p>{locale === "es" ? "Editor local · guardar no publica cambios." : "Local editor · saving does not publish changes."}</p></div>{status && <p className="admin-status" role="status">{status}</p>}
    {tab === "dashboard" && <AdminDashboard content={content} dirty={dirty} lastChange={lastChange} locale={locale} navigate={setTab} publisherAvailable={publisherAvailable} onPublish={onPublish} publishing={publishing}/>}
    {tab === "texts" && <section className="admin-card"><div className="admin-card-heading"><div><h2>{locale === "es" ? "Textos de la web" : "Website copy"}</h2><p>{locale === "es" ? "Edita el contenido de ambos idiomas sin tocar archivos fuente." : "Edit both language versions without editing source files."}</p></div><select aria-label={locale === "es" ? "Sección de textos" : "Copy section"} value={textGroup} onChange={(event) => setTextGroup(event.target.value as TextGroup)}>{groups.map((group) => <option key={group} value={group}>{groupLabels[group][locale]}</option>)}</select></div><TextEditor value={getTextScope(content.translations[locale], textGroup)} path={scopePath(textGroup)} locale={locale} onChange={setTranslation}/></section>}
    {tab === "brand" && <><section className="admin-card"><h2>{locale === "es" ? "Identidad gráfica" : "Brand assets"}</h2><p>{locale === "es" ? "Las imágenes se conservan en su formato original y viajan dentro del JSON exportado." : "Images keep their original format and are embedded in the exported JSON."}</p><BrandUpload label={locale === "es" ? "Logotipo completo (PNG recomendado)" : "Full logo (PNG recommended)"} reference={content.brand.logo} preview={imageSource(content.brand.logo)} onFile={(file) => void uploadBrand("logo", file)}/><BrandUpload label={locale === "es" ? "Icono de aplicación (PNG recomendado)" : "App icon (PNG recommended)"} reference={content.brand.icon} preview={imageSource(content.brand.icon)} onFile={(file) => void uploadBrand("icon", file)}/><p className="admin-help">{locale === "es" ? "El PNG original es el recurso inicial. La selección nueva queda como borrador y se aplica al sitio local al guardar." : "The original PNG remains the starting asset. A new selection becomes a draft and is used on this local site after saving."}</p></section><TypographyEditor locale={locale} value={content.typography || { display: "oswald", body: "nunito" }} setContent={updateContent}/></>}
    {(tab === "artists" || tab === "news" || tab === "projects" || tab === "auditions") && <CollectionEditor kind={tab} locale={locale} content={content} setContent={updateContent} addAsset={addAsset} onStatus={setStatus}/>}
    {tab === "auditions" && <AuditionAdminEditor locale={locale} content={content} setContent={updateContent} onStatus={setStatus}/>}
    {tab === "releases" && <ReleaseEditor locale={locale} content={content} setContent={updateContent} addAsset={addAsset} onStatus={setStatus}/>}
    {tab === "management" && <ManagementEditor locale={locale} content={content} setContent={updateContent} addAsset={addAsset}/>}
    {tab === "contact" && <ContactEditor locale={locale} content={content} setContent={updateContent}/>}
    {tab === "featured" && <FeaturedEditor locale={locale} content={content} setContent={updateContent}/>}
    <aside className="admin-security-note"><strong>{publisherAvailable ? (locale === "es" ? "Publicación local disponible" : "Local publishing is available") : (locale === "es" ? "Edición local solamente" : "Local editing only")}</strong><p>{publisherAvailable ? (locale === "es" ? "El publicador usa Git y Git Credential Manager en este equipo. Solo el botón «Enviar a GitHub», tras confirmarlo, crea un commit y hace push. No se exponen tokens al navegador; Cloudflare Workers despliega si el repositorio está vinculado." : "The publisher uses Git and Git Credential Manager on this computer. Only the confirmed “Push to GitHub” action commits and pushes. No token is exposed to the browser; Cloudflare Workers deploys if the repository is connected.") : (locale === "es" ? "Este panel guarda un borrador en este navegador y no lo publica. Para editar y publicar con seguridad en este equipo, inicia el publicador local; los borradores del navegador no llegan a la web pública." : "This panel saves a draft in this browser and does not publish it. To edit and publish safely, start the local publisher; browser drafts do not reach the public site.")}</p></aside></section></div></main>;
}

function AdminDashboard({ content, dirty, lastChange, locale, navigate, publisherAvailable, onPublish, publishing }: { content: SiteContent; dirty: boolean; lastChange: string; locale: Locale; navigate: (tab: Tab) => void; publisherAvailable: boolean; onPublish: () => void; publishing: boolean }) {
  const labels = locale === "es" ? { summary: "Contenido del proyecto", releases: "Lanzamientos", management: "Dirección", status: "Estado de publicación", local: "Borrador local", pending: "Cambios pendientes", synced: "Sin cambios pendientes", latest: "Último cambio de esta sesión", none: "Todavía no hay cambios en esta sesión.", shortcuts: "Accesos directos" } : { summary: "Project content", releases: "Releases", management: "Management", status: "Publication status", local: "Local draft", pending: "Pending changes", synced: "No pending changes", latest: "Last change in this session", none: "No changes in this session yet.", shortcuts: "Quick access" };
  const counts: Array<[string, number, Tab]> = [[tabLabels.artists[locale], content.artists.length, "artists"], [labels.releases, content.releases.length, "releases"], [tabLabels.news[locale], content.news.length, "news"], [tabLabels.projects[locale], content.projects.length, "projects"], [labels.management, content.management.length, "management"], [tabLabels.auditions[locale], content.auditions.es.length + content.auditions.en.length, "auditions"]];
  const shortcuts: Tab[] = ["texts", "releases", "management", "artists", "news", "projects", "auditions", "brand", "contact", "featured"];
  return <><section className="admin-card"><h2>{labels.summary}</h2><div className="admin-metrics">{counts.map(([label,count,tab])=><button className="admin-metric" key={tab} onClick={()=>navigate(tab)}><strong>{count}</strong><span>{label}</span></button>)}</div></section><section className="admin-card admin-publish-card"><h2>{labels.status}</h2><p className="admin-status-label">{publisherAvailable ? (locale === "es" ? "Git local listo · main" : "Local Git ready · main") : labels.local}</p><p>{dirty ? labels.pending : labels.synced}</p><p><strong>{labels.latest}: </strong>{lastChange || labels.none}</p><p className="admin-help">{publisherAvailable ? (locale === "es" ? "El contenido se envía solo al confirmar la acción. Si Cloudflare Workers está conectado al repositorio, podrá iniciar un despliegue; el panel no publicó nada automáticamente." : "Content is pushed only after confirmation. If Cloudflare Workers is connected to the repository, it may start a deployment; the panel has not pushed anything automatically.") : (locale === "es" ? "Guardar conserva el contenido en este navegador. Para publicarlo, ejecuta npm.cmd run admin:local y usa el botón de envío con confirmación." : "Save keeps content in this browser. To publish, run npm.cmd run admin:local and use the confirmed push button.")}</p>{publisherAvailable && <button className="admin-button admin-publish" onClick={onPublish} disabled={publishing}><CloudUpload size={16}/>{publishing ? (locale === "es" ? "Publicando…" : "Publishing…") : (locale === "es" ? "Enviar cambios confirmados" : "Push confirmed changes")}</button>}</section><section className="admin-card"><h2>{labels.shortcuts}</h2><div className="admin-shortcuts">{shortcuts.map((shortcut)=><button className="admin-button" key={shortcut} onClick={()=>navigate(shortcut)}>{tabLabels[shortcut][locale]}</button>)}</div></section></>;
}

function StatusField({ locale, value, onChange }: { locale: Locale; value: "published" | "draft" | "hidden"; onChange: (value: "published" | "draft" | "hidden") => void }) {
  return <label className="admin-field"><span>{locale === "es" ? "Visibilidad" : "Visibility"}</span><select value={value} onChange={(event) => onChange(event.target.value as "published" | "draft" | "hidden")}><option value="draft">{locale === "es" ? "Borrador" : "Draft"}</option><option value="published">{locale === "es" ? "Publicado" : "Published"}</option><option value="hidden">{locale === "es" ? "Oculto" : "Hidden"}</option></select></label>;
}

function ReleaseEditor({ locale, content, setContent, addAsset, onStatus }: { locale: Locale; content: SiteContent; setContent: (value: SiteContent | ((current: SiteContent) => SiteContent)) => void; addAsset: (file: File) => Promise<string>; onStatus: (message: string) => void }) {
  const labels = locale === "es" ? { title: "Título de adaptación", original: "Canción original", artist: "Artista original", production: "Tipo de producción", date: "Fecha de lanzamiento", description: "Descripción", credits: "Créditos", link: "Enlace de reproducción", cover: "Portada", add: "Añadir lanzamiento", delete: "¿Eliminar este lanzamiento?", history: "Distinción histórica", first: "Primer lanzamiento", known: "Más conocido", latest: "Más reciente", none: "Sin distinción" } : { title: "Adaptation title", original: "Original song", artist: "Original artist", production: "Production type", date: "Release date", description: "Description", credits: "Credits", link: "Playback link", cover: "Cover image", add: "Add release", delete: "Delete this release?", history: "Historical distinction", first: "First release", known: "Best known", latest: "Most recent", none: "None" };
  const patch = (id: string, values: Partial<ReleaseEntry>) => setContent((current) => ({ ...current, releases: current.releases.map((release) => release.id === id ? { ...release, ...values } : release) }));
  const add = () => setContent((current) => ({ ...current, releases: [...current.releases, { id: newId(), title: "", originalSong: "", originalArtist: "", productionType: { es: "", en: "" }, date: "", cover: "", description: { es: "", en: "" }, credits: { es: "", en: "" }, listenUrl: "", status: "draft", featured: false, history: "" }] }));
  const remove = (id: string) => { if (!window.confirm(labels.delete)) return; setContent((current) => ({ ...current, releases: current.releases.filter((release) => release.id !== id) })); onStatus(locale === "es" ? "Lanzamiento eliminado del borrador." : "Release removed from the draft."); };
  const upload = async (release: ReleaseEntry, file?: File) => { if (!file) return; if (!file.type.startsWith("image/")) { onStatus(locale === "es" ? "El archivo debe ser una imagen." : "Choose an image file."); return; } try { const cover = await addAsset(file); patch(release.id, { cover }); onStatus(locale === "es" ? "Portada añadida al borrador." : "Cover added to the draft."); } catch { onStatus(locale === "es" ? "No se pudo leer la imagen." : "Could not read the image."); } };
  return <section className="admin-card"><div className="admin-card-heading"><div><h2>{tabLabels.releases[locale]}</h2><p>{locale === "es" ? "Separa los datos de la canción original de los de la adaptación de PINK NOISE." : "Keep original-song details separate from the PINK NOISE adaptation."}</p></div><button className="admin-button admin-save" onClick={add}>+ {labels.add}</button></div>{content.releases.map((release,index)=><article className="admin-record" key={release.id} data-record-id={release.id}><div className="admin-record-heading"><span>{String(index+1).padStart(2,"0")} · {release.title || (locale === "es" ? "Sin título" : "Untitled")}</span><button className="admin-icon-button" aria-label={labels.delete} onClick={()=>remove(release.id)}><X size={17}/></button></div><Field label={labels.title} value={release.title} onChange={(title)=>patch(release.id,{title})}/><Field label={labels.original} value={release.originalSong} onChange={(originalSong)=>patch(release.id,{originalSong})}/><Field label={labels.artist} value={release.originalArtist} onChange={(originalArtist)=>patch(release.id,{originalArtist})}/><LocalizedField label={labels.production} value={release.productionType} locale={locale} onChange={(productionType)=>patch(release.id,{productionType})}/><Field label={labels.date} value={release.date} onChange={(date)=>patch(release.id,{date})}/><LocalizedField label={labels.description} value={release.description} locale={locale} multiline onChange={(description)=>patch(release.id,{description})}/><LocalizedField label={labels.credits} value={release.credits} locale={locale} multiline onChange={(credits)=>patch(release.id,{credits})}/><Field label={labels.link} value={release.listenUrl} onChange={(listenUrl)=>patch(release.id,{listenUrl})}/><StatusField locale={locale} value={release.status} onChange={(status)=>patch(release.id,{status})}/><label className="admin-field"><span>{labels.history}</span><select value={release.history} onChange={(event)=>patch(release.id,{history:event.target.value as ReleaseEntry["history"]})}><option value="">{labels.none}</option><option value="first">{labels.first}</option><option value="known">{labels.known}</option><option value="latest">{labels.latest}</option></select></label><label className="admin-feature-toggle"><input type="checkbox" checked={release.featured} onChange={(event)=>patch(release.id,{featured:event.target.checked})}/>{locale === "es" ? "Destacar en ABOUT" : "Feature on ABOUT"}</label><div className="admin-image-field"><label className="admin-button"><ImagePlus size={15}/>{labels.cover}<input type="file" accept="image/*" onChange={(event)=>void upload(release,event.target.files?.[0])}/></label>{release.cover && <span>{content.assets.find((asset)=>`asset://${asset.id}`===release.cover)?.name || release.cover}</span>}</div></article>)}</section>;
}

function ManagementEditor({ locale, content, setContent, addAsset }: { locale: Locale; content: SiteContent; setContent: (value: SiteContent | ((current: SiteContent) => SiteContent)) => void; addAsset: (file: File) => Promise<string> }) {
  const labels = locale === "es" ? { heading: "OUR MANAGEMENT", name: "Nombre", category: "Etapa", former: "Dirección anterior", current: "Dirección actual", role: "Cargo", photo: "Fotografía o avatar", bio: "Biografía", period: "Periodo de gestión", social: "Redes sociales", add: "Añadir perfil" } : { heading: "OUR MANAGEMENT", name: "Name", category: "Stage", former: "Former Management", current: "Current Management", role: "Role", photo: "Photo or avatar", bio: "Biography", period: "Management period", social: "Social links", add: "Add profile" };
  const patch = (id: string, values: Partial<ManagementEntry>) => setContent((current) => ({ ...current, management: current.management.map((profile) => profile.id===id?{...profile,...values}:profile) }));
  const add = () => setContent((current) => ({ ...current, management: [...current.management, { id: newId(), name: "", category: "current", role: { es: "", en: "" }, photo: "", bio: { es: "", en: "" }, period: "", socials: [] }] }));
  const upload = async (profile: ManagementEntry, file?: File) => { if(!file)return; if(!file.type.startsWith("image/"))return; const photo=await addAsset(file); patch(profile.id,{photo}); };
  return <section className="admin-card"><div className="admin-card-heading"><div><h2>{labels.heading}</h2><p>{locale === "es" ? "Los campos sin datos se conservan vacíos. Las versiones de idioma se editan por separado." : "Unknown fields stay blank. Each language version is edited independently."}</p></div><button className="admin-button admin-save" onClick={add}>+ {labels.add}</button></div>{content.management.map((profile,index)=><article className="admin-record" key={profile.id} data-record-id={profile.id}><div className="admin-record-heading"><span>{String(index+1).padStart(2,"0")} · {profile.name || (locale === "es"?"Sin nombre":"Unnamed")}</span><button className="admin-icon-button" aria-label={locale === "es"?"Eliminar perfil":"Remove profile"} onClick={()=>{if(window.confirm(locale === "es"?"¿Eliminar este perfil?":"Delete this profile?"))setContent((current)=>({...current,management:current.management.filter((item)=>item.id!==profile.id)}));}}><X size={17}/></button></div><Field label={labels.name} value={profile.name} onChange={(name)=>patch(profile.id,{name})}/><label className="admin-field"><span>{labels.category}</span><select value={profile.category} onChange={(event)=>patch(profile.id,{category:event.target.value as ManagementEntry["category"]})}><option value="former">{labels.former}</option><option value="current">{labels.current}</option></select></label><LocalizedField label={labels.role} value={profile.role} locale={locale} onChange={(role)=>patch(profile.id,{role})}/><LocalizedField label={labels.bio} value={profile.bio} locale={locale} multiline onChange={(bio)=>patch(profile.id,{bio})}/><Field label={labels.period} value={profile.period} onChange={(period)=>patch(profile.id,{period})}/><div className="admin-image-field"><label className="admin-button"><ImagePlus size={15}/>{labels.photo}<input type="file" accept="image/*" onChange={(event)=>void upload(profile,event.target.files?.[0])}/></label>{profile.photo&&<span>{content.assets.find((asset)=>`asset://${asset.id}`===profile.photo)?.name||profile.photo}</span>}</div><div className="admin-card-heading"><h3>{labels.social}</h3><button className="admin-button" onClick={()=>patch(profile.id,{socials:[...profile.socials,{id:newId(),label:"",url:""}]})}>+ {locale === "es"?"Añadir enlace":"Add link"}</button></div>{profile.socials.map((social)=><div className="admin-social-row" key={social.id}><Field label="Nombre" value={social.label} onChange={(label)=>patch(profile.id,{socials:profile.socials.map((item)=>item.id===social.id?{...item,label}:item)})}/><Field label="URL" value={social.url} onChange={(url)=>patch(profile.id,{socials:profile.socials.map((item)=>item.id===social.id?{...item,url}:item)})}/><button className="admin-icon-button" aria-label={locale === "es"?"Eliminar enlace":"Remove link"} onClick={()=>patch(profile.id,{socials:profile.socials.filter((item)=>item.id!==social.id)})}><X size={17}/></button></div>)}</article>)}</section>;
}

function scopePath(group: TextGroup): Array<string> { return group === "home" || group === "nav" ? [group] : group === "general" ? [] : ["pages", group]; }
function getTextScope(dictionary: SiteContent["translations"][Locale], group: TextGroup): unknown {
  if (group === "general") return { footer: dictionary.footer, placeholder: dictionary.placeholder, more: dictionary.more };
  if (group === "home") return dictionary.home;
  if (group === "nav") return dictionary.nav;
  return dictionary.pages[group];
}

function TextEditor({ value, path, locale, onChange }: { value: unknown; path: Array<string | number>; locale: Locale; onChange: (path: Array<string | number>, value: string) => void }) {
  if (typeof value === "string") {
    const title = labelFor(String(path[path.length - 1] ?? "text"), locale);
    return <label className="admin-field"><span>{title}</span>{value.length > 100 ? <textarea rows={4} value={value} onChange={(event) => onChange(path, event.target.value)}/> : <input value={value} onChange={(event) => onChange(path, event.target.value)}/>}</label>;
  }
  if (Array.isArray(value)) return <div className="admin-array">{value.map((item, index) => <div key={index} className="admin-array-item"><span className="admin-array-index">{String(index + 1).padStart(2, "0")}</span><TextEditor value={item} path={[...path, index]} locale={locale} onChange={onChange}/></div>)}</div>;
  if (value && typeof value === "object") return <details className="admin-object" open={path.length < 2}><summary>{labelFor(String(path[path.length - 1] ?? ""), locale)}</summary><div className="admin-object-fields">{Object.entries(value).map(([key, item]) => <TextEditor key={key} value={item} path={[...path, key]} locale={locale} onChange={onChange}/>)}</div></details>;
  return null;
}

function BrandUpload({ label, reference, preview, onFile }: { label: string; reference: string; preview: string; onFile: (file?: File) => void }) {
  return <div className="admin-brand-row"><div className="admin-brand-preview">{preview && <Image src={preview} alt="" width={300} height={300} unoptimized/>}</div><div className="admin-brand-meta"><strong>{label}</strong><code>{reference.startsWith("asset://") ? "Archivo importado" : reference}</code><label className="admin-button"><ImagePlus size={16}/>Seleccionar imagen<input type="file" accept="image/*" onChange={(event) => onFile(event.target.files?.[0])}/></label></div></div>;
}

function Field({ label, value, onChange, multiline = false }: { label: string; value: string; onChange: (value: string) => void; multiline?: boolean }) {
  return <label className="admin-field"><span>{label}</span>{multiline ? <textarea rows={3} value={value} onChange={(event) => onChange(event.target.value)}/> : <input value={value} onChange={(event) => onChange(event.target.value)}/>}</label>;
}

function LocalizedField({ label, value, locale, onChange, multiline }: { label: string; value: LocalizedText; locale: Locale; onChange: (value: LocalizedText) => void; multiline?: boolean }) {
  return <Field label={`${label} · ${locale.toUpperCase()}`} value={value[locale] || ""} multiline={multiline} onChange={(text) => onChange({ ...value, [locale]: text })}/>;
}

function CollectionEditor({ kind, locale, content, setContent, addAsset, onStatus }: { kind: "artists" | "news" | "projects" | "auditions"; locale: Locale; content: SiteContent; setContent: (value: SiteContent | ((current: SiteContent) => SiteContent)) => void; addAsset: (file: File) => Promise<string>; onStatus: (message: string) => void }) {
  if (kind === "artists") return <ArtistCollectionEditor locale={locale} artists={content.artists} content={content} setContent={setContent} addAsset={addAsset} onStatus={onStatus}/>;
  const isAudition = kind === "auditions";
  const records = (isAudition ? content.auditions[locale] : content[kind]) as CollectionItem[];
  const title = tabLabels[kind][locale];
  const collectionHelp = kind === "news"
    ? (locale === "es" ? "Añade la imagen, fecha, título, resumen y texto completo. El selector ES/EN cambia el idioma que estás editando." : "Add an image, date, title, summary, and full article copy. The ES/EN selector changes the language being edited.")
    : kind === "projects"
      ? (locale === "es" ? "Añade la canción original, detalles, imagen y estado del proyecto. La visibilidad se configura por separado." : "Add the original song, details, image, and project progress. Visibility is configured separately.")
      : (locale === "es" ? "Los elementos nuevos quedan como borradores editables; añade solo información confirmada." : "New items remain editable drafts; add confirmed information only.");
  const recordCollection = (source: SiteContent): CollectionItem[] => (isAudition ? source.auditions[locale] : source[kind]) as CollectionItem[];
  const patchRecord = (id: string, path: string, value: unknown) => setContent((current) => {
    const next = JSON.parse(JSON.stringify(current)) as SiteContent;
    const list = recordCollection(next); const index = list.findIndex((item) => item.id === id);
    if (index >= 0) list[index] = changeAtPath(list[index], path.split("."), value) as CollectionItem;
    return next;
  });
  const addRecord = () => {
    const id = newId();
    const localized = (): LocalizedText => ({ es: "", en: "" });
    const empty: CollectionItem = kind === "news" ? { id, slug: `noticia-${id.slice(0, 6)}`, date: "", title: localized(), summary: localized(), body: localized(), image: "", status: "draft" } : kind === "projects" ? { id, slug: `proyecto-${id.slice(0, 6)}`, title: localized(), summary: localized(), body: localized(), image: "", unit: "", originalSong: "", progressStatus: "in-progress", status: "draft" } : { id, title: localized(), date: localized(), requirements: localized(), description: localized(), instructions: localized(), link: "", status: "draft" };
    setContent((current) => isAudition ? { ...current, auditions: { ...current.auditions, [locale]: [...current.auditions[locale], empty as AuditionEntry] } } : { ...current, [kind]: [...current[kind], empty] } as SiteContent);
  };
  const removeRecord = (id: string) => {
    const prompt = locale === "es" ? "¿Eliminar este elemento del borrador local?" : "Remove this item from the local draft?";
    if (!window.confirm(prompt)) return;
    setContent((current) => isAudition ? { ...current, auditions: { ...current.auditions, [locale]: current.auditions[locale].filter((item) => item.id !== id) } } : { ...current, [kind]: current[kind].filter((item) => item.id !== id) } as SiteContent);
    onStatus(locale === "es" ? "Elemento eliminado del borrador." : "Item removed from the draft.");
  };
  const uploadImage = async (item: CollectionItem, file?: File) => {
    if (!file) return;
    if (!file.type.startsWith("image/")) { onStatus(locale === "es" ? "El archivo debe ser una imagen." : "Choose an image file."); return; }
    try { const ref = await addAsset(file); patchRecord(item.id, "image", ref); onStatus(locale === "es" ? "Imagen adjuntada al elemento." : "Image attached to item."); }
    catch { onStatus(locale === "es" ? "No se pudo leer la imagen." : "Could not read the image."); }
  };
  return <section className="admin-card">
    <div className="admin-card-heading"><div><h2>{title}</h2><p>{collectionHelp}</p></div><button className="admin-button admin-save" onClick={addRecord}>+ {locale === "es" ? "Añadir" : "Add"}</button></div>
    {records.length === 0 && <div className="admin-empty">{locale === "es" ? "Todavía no hay elementos. Usa «Añadir» para crear un borrador." : "There are no items yet. Use “Add” to create a draft."}</div>}
    {records.map((item, index) => <article className="admin-record" key={item.id} data-record-id={item.id}>
      <div className="admin-record-heading"><span>{String(index + 1).padStart(2, "0")}</span><button className="admin-icon-button" aria-label={locale === "es" ? "Eliminar" : "Remove"} onClick={() => removeRecord(item.id)}><X size={17}/></button></div>
      {"name" in item && <LocalizedField label={locale === "es" ? "Nombre artístico" : "Artist name"} value={item.name} locale={locale} onChange={(value) => patchRecord(item.id, "name", value)}/>}
      {"title" in item && <LocalizedField label={locale === "es" ? "Título" : "Title"} value={item.title} locale={locale} onChange={(value) => patchRecord(item.id, "title", value)}/>}
      {"description" in item && <LocalizedField label={locale === "es" ? "Descripción" : "Description"} value={item.description} locale={locale} multiline onChange={(value) => patchRecord(item.id, "description", value)}/>}
      {"additionalInfo" in item && <LocalizedField label={locale === "es" ? "Información adicional" : "Additional information"} value={item.additionalInfo} locale={locale} multiline onChange={(value) => patchRecord(item.id, "additionalInfo", value)}/>}
      {"summary" in item && <LocalizedField label={locale === "es" ? "Resumen" : "Summary"} value={item.summary} locale={locale} multiline onChange={(value) => patchRecord(item.id, "summary", value)}/>}
      {"body" in item && <LocalizedField label={kind === "news" ? (locale === "es" ? "Texto completo de la noticia" : "Full news article") : (locale === "es" ? "Descripción completa del proyecto" : "Full project details")} value={item.body} locale={locale} multiline onChange={(value) => patchRecord(item.id, "body", value)}/>}
      {"requirements" in item && <LocalizedField label={locale === "es" ? "Requisitos" : "Requirements"} value={item.requirements} locale={locale} multiline onChange={(value) => patchRecord(item.id, "requirements", value)}/>}
      {"instructions" in item && <LocalizedField label={locale === "es" ? "Instrucciones" : "Instructions"} value={item.instructions} locale={locale} multiline onChange={(value) => patchRecord(item.id, "instructions", value)}/>}
      {"date" in item && <Field label={locale === "es" ? "Fecha (texto editable)" : "Date (editable text)"} value={typeof item.date === "string" ? item.date : (item.date as LocalizedText)[locale]} onChange={(value) => patchRecord(item.id, "date", typeof item.date === "string" ? value : { ...(item.date as LocalizedText), [locale]: value })}/>}
      {"link" in item && <Field label={locale === "es" ? "Enlace externo opcional" : "Optional external link"} value={item.link} onChange={(value) => patchRecord(item.id, "link", value)}/>}
      {"unit" in item && <Field label={locale === "es" ? "Unidad (opcional)" : "Unit (optional)"} value={typeof item.unit === "string" ? item.unit : item.unit[locale]} onChange={(value) => patchRecord(item.id, "unit", typeof item.unit === "string" ? value : { ...item.unit, [locale]: value })}/>}
      {"originalSong" in item && <Field label={locale === "es" ? "Canción original (opcional)" : "Original song (optional)"} value={item.originalSong} onChange={(value) => patchRecord(item.id, "originalSong", value)}/>}
      {"progressStatus" in item && <label className="admin-field"><span>{locale === "es" ? "Estado del proyecto" : "Project progress"}</span><select value={item.progressStatus} onChange={(event) => patchRecord(item.id, "progressStatus", event.target.value as ProjectProgressStatus)}><option value="in-progress">{locale === "es" ? "En proceso" : "In progress"}</option><option value="cancelled">{locale === "es" ? "Cancelado" : "Cancelled"}</option><option value="remade">{locale === "es" ? "Rehecho" : "Remade"}</option><option value="published">{locale === "es" ? "Publicado" : "Published"}</option></select></label>}
      {"slug" in item && <Field label="Slug" value={item.slug} onChange={(value) => patchRecord(item.id, "slug", slugify(value))}/>}
      <StatusField locale={locale} value={item.status} onChange={(value) => patchRecord(item.id, "status", value)}/>
      {"image" in item && <div className="admin-inline-media"><div className="admin-image-field"><label className="admin-button"><ImagePlus size={15}/>{locale === "es" ? "Elegir imagen" : "Choose image"}<input type="file" accept="image/*" onChange={(event) => void uploadImage(item, event.target.files?.[0])}/></label>{item.image && <span>{content.assets.find((asset) => `asset://${asset.id}` === item.image)?.name || item.image}</span>}</div>{item.image && <Image className="admin-inline-image-preview" src={resolveMedia(item.image, content.assets)} alt={locale === "es" ? `Vista previa: ${"title" in item ? item.title[locale] : "imagen"}` : `Preview: ${"title" in item ? item.title[locale] : "image"}`} width={640} height={360} unoptimized/>}</div>}
    </article>)}
  </section>;
}

function TypographyEditor({ locale, value, setContent }: { locale: Locale; value: SiteContent["typography"]; setContent: (value: SiteContent | ((current: SiteContent) => SiteContent)) => void }) {
  const options: Array<{ value: FontFamilyKey; label: string }> = [{ value: "syne", label: "Syne" }, { value: "oswald", label: "Oswald" }, { value: "halant", label: "Halant" }, { value: "nunito", label: "Nunito Sans"}];
  return <section className="admin-card typography-editor"><div className="admin-card-heading"><div><h2>{locale === "es" ? "Tipografía" : "Typography"}</h2><p>{locale === "es" ? "Elige entre las fuentes ya instaladas. Se aplica al sitio y queda en el borrador." : "Choose from the fonts already loaded. The selection applies to the site and stays in the draft."}</p></div></div><div className="admin-font-grid"><label className="admin-field"><span>{locale === "es" ? "Fuente de títulos" : "Heading font"}</span><select value={value.display} onChange={(event) => setContent((current) => ({ ...current, typography: { ...current.typography, display: event.target.value as FontFamilyKey } }))}>{options.map((option) => <option key={option.value} value={option.value}>{option.label}</option>)}</select></label><label className="admin-field"><span>{locale === "es" ? "Fuente de textos" : "Body font"}</span><select value={value.body} onChange={(event) => setContent((current) => ({ ...current, typography: { ...current.typography, body: event.target.value as FontFamilyKey } }))}>{options.map((option) => <option key={option.value} value={option.value}>{option.label}</option>)}</select></label></div><div className="admin-font-preview"><strong style={{ fontFamily: "var(--font-display)" }}>PINK NOISE</strong><span style={{ fontFamily: "var(--font-body)" }}>{locale === "es" ? "Una muestra de texto para previsualizar la selección." : "A text sample to preview your selection."}</span></div></section>;
}

function ContactEditor({ locale, content, setContent }: { locale: Locale; content: SiteContent; setContent: (value: SiteContent | ((current: SiteContent) => SiteContent)) => void }) {
  const info = content.contact[locale];
  return <section className="admin-card"><h2>{locale === "es" ? "Canales oficiales" : "Official channels"}</h2><p>{locale === "es" ? "Deja los campos vacíos hasta tener datos confirmados." : "Leave fields empty until details are confirmed."}</p><Field label={locale === "es" ? "Correo electrónico" : "Email address"} value={info.email} onChange={(email) => setContent((current) => ({ ...current, contact: { ...current.contact, [locale]: { ...current.contact[locale], email } } }))}/><div className="admin-card-heading"><h3>{locale === "es" ? "Redes sociales" : "Social accounts"}</h3><button className="admin-button" onClick={() => setContent((current) => ({ ...current, contact: { ...current.contact, [locale]: { ...current.contact[locale], socials: [...current.contact[locale].socials, { id: newId(), label: "", url: "" }] } } }))}>+ {locale === "es" ? "Añadir enlace" : "Add link"}</button></div>{info.socials.map((social) => <div className="admin-social-row" key={social.id}><Field label={locale === "es" ? "Nombre" : "Label"} value={social.label} onChange={(label) => setContent((current) => ({ ...current, contact: { ...current.contact, [locale]: { ...current.contact[locale], socials: current.contact[locale].socials.map((item) => item.id === social.id ? { ...item, label } : item) } } }))}/><Field label="URL" value={social.url} onChange={(url) => setContent((current) => ({ ...current, contact: { ...current.contact, [locale]: { ...current.contact[locale], socials: current.contact[locale].socials.map((item) => item.id === social.id ? { ...item, url } : item) } } }))}/><button className="admin-icon-button" aria-label={locale === "es" ? "Eliminar enlace" : "Remove link"} onClick={() => setContent((current) => ({ ...current, contact: { ...current.contact, [locale]: { ...current.contact[locale], socials: current.contact[locale].socials.filter((item) => item.id !== social.id) } } }))}><X size={17}/></button></div>)}</section>;
}

function FeaturedEditor({ locale, content, setContent }: { locale: Locale; content: SiteContent; setContent: (value: SiteContent | ((current: SiteContent) => SiteContent)) => void }) {
  const collections = useMemo(() => ({ artists: content.artists.map((item) => ({ id: item.id, label: item.name[locale] || item.name.es })), news: content.news.map((item) => ({ id: item.id, label: item.title[locale] || item.title.es })), projects: content.projects.map((item) => ({ id: item.id, label: item.title[locale] || item.title.es })) }), [content, locale]);
  const update = (category: keyof typeof collections, id: string, checked: boolean) => setContent((current) => {
    const values = current.featured[locale][category];
    return { ...current, featured: { ...current.featured, [locale]: { ...current.featured[locale], [category]: checked ? [...values, id] : values.filter((value) => value !== id) } } };
  });
  return <section className="admin-card"><h2>{locale === "es" ? "Contenido de portada" : "Homepage highlights"}</h2><p>{locale === "es" ? "Selecciona qué entradas aprobadas aparecen en la portada." : "Choose which confirmed entries appear on the homepage."}</p>{(Object.keys(collections) as Array<keyof typeof collections>).map((category) => <fieldset className="admin-feature-group" key={category}><legend>{tabLabels[category][locale]}</legend>{collections[category].length === 0 ? <p className="admin-help">{locale === "es" ? "No hay contenido para destacar todavía." : "There is no content to feature yet."}</p> : collections[category].map((item) => <label key={item.id}><input type="checkbox" checked={content.featured[locale][category].includes(item.id)} onChange={(event) => update(category, item.id, event.target.checked)}/><span>{item.label || (locale === "es" ? "Sin título" : "Untitled")}</span></label>)}</fieldset>)}</section>;
}
