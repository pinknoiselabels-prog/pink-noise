"use client";

import { useState } from "react";
import Image from "next/image";
import { ArrowDown, ArrowUp, AtSign, Globe, ImagePlus, Link2, Music2, Plus, Video, X } from "lucide-react";
import type { ArtistCrop, ArtistEntry, ArtistSocialLink, ArtistSocialPlatform, LocalizedText, SiteContent } from "@/data/site-content";
import { resolveMedia } from "@/data/site-content";
import { ArtistPhotoEditor } from "./ArtistPhotoEditor";

const platforms: Array<{ value: ArtistSocialPlatform; label: { es: string; en: string }; icon: string }> = [
  { value: "instagram", label: { es: "Instagram", en: "Instagram" }, icon: "AtSign" }, { value: "tiktok", label: { es: "TikTok", en: "TikTok" }, icon: "Video" },
  { value: "youtube", label: { es: "YouTube", en: "YouTube" }, icon: "Video" }, { value: "x", label: { es: "X", en: "X" }, icon: "AtSign" },
  { value: "spotify", label: { es: "Spotify", en: "Spotify" }, icon: "Music2" }, { value: "apple-music", label: { es: "Apple Music", en: "Apple Music" }, icon: "Music2" },
  { value: "soundcloud", label: { es: "SoundCloud", en: "SoundCloud" }, icon: "Music2" }, { value: "facebook", label: { es: "Facebook", en: "Facebook" }, icon: "Globe" },
  { value: "website", label: { es: "Sitio web", en: "Website" }, icon: "Globe" }, { value: "custom", label: { es: "Personalizada", en: "Custom" }, icon: "Link2" },
];
const icons = { Globe, Music2, Link2, AtSign, Video };
const blankText = (): LocalizedText => ({ es: "", en: "" });
const newId = () => typeof crypto !== "undefined" && "randomUUID" in crypto ? crypto.randomUUID() : `${Date.now()}-${Math.random().toString(36).slice(2)}`;

export function createArtist(id: string, order: number): ArtistEntry {
  return { id, slug: "", name: blankText(), realName: blankText(), description: blankText(), additionalInfo: blankText(), role: blankText(), unit: blankText(), image: "", imageOriginal: "", crop: { x: 0, y: 0, zoom: 1 }, socials: [], order, status: "draft" };
}

export function ArtistCollectionEditor({ locale, artists, content, setContent, addAsset, onStatus }: {
  locale: "es" | "en";
  artists: ArtistEntry[];
  content: SiteContent;
  setContent: (value: SiteContent | ((current: SiteContent) => SiteContent)) => void;
  addAsset: (file: File) => Promise<string>;
  onStatus: (message: string) => void;
}) {
  const [editing, setEditing] = useState<{ artistId: string; src: string; crop: ArtistCrop; previousOriginal: string; restoreOriginalOnCancel: boolean } | null>(null);
  const labels = locale === "es" ? { heading: "Perfiles de artistas", description: "Administra perfiles bilingües. Los borradores y perfiles ocultos no aparecen en la web pública.", add: "Añadir artista", empty: "Todavía no hay artistas. Crea un borrador para comenzar.", remove: "¿Eliminar este artista del borrador local?", name: "Nombre artístico", realName: "Nombre real (opcional)", role: "Rol / posición", unit: "Unidad o proyecto", biography: "Biografía", more: "Información adicional", slug: "Ruta del perfil (slug)", order: "Orden de aparición", photo: "Fotografía cuadrada", choose: "Elegir fotografía", crop: "Ajustar recorte", original: "Imagen original conservada", socials: "Redes sociales", addSocial: "Añadir enlace", platform: "Plataforma", label: "Nombre visible", url: "URL", icon: "Icono Lucide", duplicate: "Este enlace ya está añadido.", invalid: "Introduce una URL válida con http:// o https://.", orderUp: "Subir enlace", orderDown: "Bajar enlace", removeLink: "Eliminar enlace", imageAdded: "Original listo para recortar.", imageError: "Elige PNG, JPEG, WebP, GIF o AVIF de hasta 10 MB.", nameRequired: "Escribe un nombre para la plataforma personalizada." }
    : { heading: "Artist profiles", description: "Manage bilingual profiles. Draft and hidden profiles are not shown publicly.", add: "Add artist", empty: "There are no artists yet. Create a draft to begin.", remove: "Remove this artist from the local draft?", name: "Stage name", realName: "Real name (optional)", role: "Role / position", unit: "Unit or project", biography: "Biography", more: "Additional information", slug: "Profile route (slug)", order: "Display order", photo: "Square profile photo", choose: "Choose photo", crop: "Adjust crop", original: "Original image preserved", socials: "Social links", addSocial: "Add link", platform: "Platform", label: "Display name", url: "URL", icon: "Lucide icon", duplicate: "This link is already listed.", invalid: "Enter a valid URL beginning with http:// or https://.", orderUp: "Move link up", orderDown: "Move link down", removeLink: "Remove link", imageAdded: "Original ready to crop.", imageError: "Choose a PNG, JPEG, WebP, GIF, or AVIF image up to 10 MB.", nameRequired: "Add a name for the custom platform." };
  const update = (artistId: string, patch: Partial<ArtistEntry>) => setContent((current) => ({ ...current, artists: current.artists.map((artist) => artist.id === artistId ? { ...artist, ...patch } : artist) }));
  const uploadOriginal = async (artist: ArtistEntry, file?: File) => {
    if (!file) return;
    if (!["image/png", "image/jpeg", "image/webp", "image/gif", "image/avif"].includes(file.type) || file.size > 10 * 1024 * 1024) { onStatus(labels.imageError); return; }
    try {
      const original = await addAsset(file);
      const source = await fileAsDataUrl(file);
      update(artist.id, { imageOriginal: original });
      setEditing({ artistId: artist.id, src: source, crop: { x: 0, y: 0, zoom: 1 }, previousOriginal: artist.imageOriginal, restoreOriginalOnCancel: true });
      onStatus(labels.imageAdded);
    } catch { onStatus(labels.imageError); }
  };
  const openCrop = (artist: ArtistEntry) => {
    const original = artist.imageOriginal || artist.image;
    const src = resolveMedia(original, content.assets);
    if (src) setEditing({ artistId: artist.id, src, crop: artist.crop || { x: 0, y: 0, zoom: 1 }, previousOriginal: original, restoreOriginalOnCancel: false });
  };
  const add = () => {
    const id = newId();
    setContent((current) => ({ ...current, artists: [...current.artists, createArtist(id, current.artists.length)] }));
  };
  const remove = (id: string) => {
    if (!window.confirm(labels.remove)) return;
    setContent((current) => ({ ...current, artists: current.artists.filter((artist) => artist.id !== id) }));
    onStatus(locale === "es" ? "Artista eliminado del borrador." : "Artist removed from the draft.");
  };

  return <section className="admin-card"><div className="admin-card-heading"><div><h2>{labels.heading}</h2><p>{labels.description}</p></div><button className="admin-button admin-save" type="button" onClick={add}>+ {labels.add}</button></div>
    {artists.length === 0 && <div className="admin-empty">{labels.empty}</div>}
    {artists.map((artist) => <article className="admin-record artist-admin-record" key={artist.id} data-record-id={artist.id}>
      <div className="admin-record-heading"><span>{String(artist.order + 1).padStart(2, "0")} · {artist.name[locale] || (locale === "es" ? "Nuevo artista" : "New artist")}</span><button type="button" className="admin-icon-button" aria-label={locale === "es" ? "Eliminar artista" : "Remove artist"} onClick={() => remove(artist.id)}><X size={17}/></button></div>
      <LocalizedField label={labels.name} value={artist.name} locale={locale} onChange={(name) => update(artist.id, { name })}/>
      <LocalizedField label={labels.realName} value={artist.realName} locale={locale} onChange={(realName) => update(artist.id, { realName })}/>
      <LocalizedField label={labels.role} value={artist.role} locale={locale} onChange={(role) => update(artist.id, { role })}/>
      <LocalizedField label={labels.unit} value={artist.unit} locale={locale} onChange={(unit) => update(artist.id, { unit })}/>
      <LocalizedField label={labels.biography} value={artist.description} locale={locale} multiline onChange={(description) => update(artist.id, { description })}/>
      <LocalizedField label={labels.more} value={artist.additionalInfo} locale={locale} multiline onChange={(additionalInfo) => update(artist.id, { additionalInfo })}/>
      <AdminField label={labels.slug} value={artist.slug} onChange={(slug) => update(artist.id, { slug: slugify(slug) })}/>
      <AdminField label={labels.order} type="number" value={String(artist.order)} onChange={(value) => update(artist.id, { order: Number(value) || 0 })}/>
      <label className="admin-field"><span>{locale === "es" ? "Visibilidad" : "Visibility"}</span><select value={artist.status} onChange={(event) => update(artist.id, { status: event.target.value as ArtistEntry["status"] })}><option value="draft">{locale === "es" ? "Borrador" : "Draft"}</option><option value="published">{locale === "es" ? "Publicado" : "Published"}</option><option value="hidden">{locale === "es" ? "Oculto" : "Hidden"}</option></select></label>
      <div className="artist-photo-admin"><div className="artist-photo-square">{artist.image && <Image src={resolveMedia(artist.image, content.assets)} alt="" width={150} height={150} unoptimized/>}</div><div><strong>{labels.photo}</strong><p>{artist.imageOriginal ? labels.original : (locale === "es" ? "Aún no se ha seleccionado una fotografía." : "No photo selected yet.")}</p><label className="admin-button"><ImagePlus size={15}/>{labels.choose}<input type="file" accept="image/png,image/jpeg,image/webp,image/gif,image/avif" onChange={(event) => void uploadOriginal(artist, event.target.files?.[0])}/></label>{artist.imageOriginal && <button type="button" className="admin-button" onClick={() => openCrop(artist)}>{labels.crop}</button>}</div></div>
      <SocialEditor artist={artist} locale={locale} labels={labels} update={update}/>
    </article>)}
    {editing && <ArtistPhotoEditor key={editing.artistId} src={editing.src} initialCrop={editing.crop} locale={locale} onCancel={() => { if (editing.restoreOriginalOnCancel) update(editing.artistId, { imageOriginal: editing.previousOriginal }); setEditing(null); }} onApply={(file, crop) => {
      const targetId = editing.artistId;
      void addAsset(file).then((image) => { update(targetId, { image, crop }); setEditing(null); onStatus(locale === "es" ? "Recorte cuadrado añadido al borrador; el original se conserva." : "Square crop added to the draft; the original is preserved."); }).catch(() => onStatus(labels.imageError));
    }}/>}
  </section>;
}

function SocialEditor({ artist, locale, labels, update }: { artist: ArtistEntry; locale: "es" | "en"; labels: Record<string, string>; update: (id: string, patch: Partial<ArtistEntry>) => void }) {
  const add = () => update(artist.id, { socials: [...artist.socials, { id: newId(), platform: "instagram", label: "Instagram", url: "", icon: "Instagram" }] });
  const edit = (id: string, patch: Partial<ArtistSocialLink>) => update(artist.id, { socials: artist.socials.map((social) => social.id === id ? { ...social, ...patch } : social) });
  const reorder = (index: number, direction: -1 | 1) => {
    const next = [...artist.socials];
    const target = index + direction;
    if (target < 0 || target >= next.length) return;
    [next[index], next[target]] = [next[target], next[index]];
    update(artist.id, { socials: next });
  };
  const urls = artist.socials.map((item) => normalizeUrl(item.url).toLowerCase());
  return <section className="artist-social-editor"><div className="admin-card-heading"><h3>{labels.socials}</h3><button type="button" className="admin-button" onClick={add}><Plus size={14}/>{labels.addSocial}</button></div>
    {artist.socials.map((social, index) => {
      const url = normalizeUrl(social.url);
      let valid = true;
      if (url) { try { const parsed = new URL(url); valid = ["https:", "http:"].includes(parsed.protocol); } catch { valid = false; } }
      const duplicate = !!url && urls.filter((value) => value === url.toLowerCase()).length > 1;
      const chosen = platforms.find((item) => item.value === social.platform);
      return <div className="artist-social-card" key={social.id}>
        <label className="admin-field"><span>{labels.platform}</span><select value={social.platform} onChange={(event) => { const platform = event.target.value as ArtistSocialPlatform; const option = platforms.find((item) => item.value === platform)!; edit(social.id, { platform, label: platform === "custom" ? "" : option.label[locale], icon: option.icon }); }} aria-label={labels.platform}>{platforms.map((platform) => <option key={platform.value} value={platform.value}>{platform.label[locale]}</option>)}</select></label>
        <AdminField label={labels.label} value={social.label} onChange={(label) => edit(social.id, { label })}/>
        <label className="admin-field"><span>{labels.url}</span><input type="url" inputMode="url" placeholder="https://" value={social.url} aria-invalid={!valid || duplicate} onChange={(event) => edit(social.id, { url: event.target.value })}/>{!valid && <small className="artist-social-error">{labels.invalid}</small>}{duplicate && <small className="artist-social-error">{labels.duplicate}</small>}</label>
        {social.platform === "custom" && <label className="admin-field"><span>{labels.icon}</span><select value={social.icon || "Link2"} onChange={(event) => edit(social.id, { icon: event.target.value })}><option value="Link2">{locale === "es" ? "Enlace" : "Link"}</option><option value="Globe">{locale === "es" ? "Globo" : "Globe"}</option><option value="AtSign">{locale === "es" ? "Arroba" : "At sign"}</option><option value="Video">{locale === "es" ? "Vídeo" : "Video"}</option><option value="Music2">{locale === "es" ? "Música" : "Music"}</option></select></label>}
        {chosen && <span className="artist-social-icon" aria-hidden="true">{renderIcon(social.icon || chosen.icon)}</span>}
        <div className="artist-social-order"><button type="button" className="admin-icon-button" aria-label={labels.orderUp} onClick={() => reorder(index, -1)} disabled={index === 0}><ArrowUp size={15}/></button><button type="button" className="admin-icon-button" aria-label={labels.orderDown} onClick={() => reorder(index, 1)} disabled={index === artist.socials.length - 1}><ArrowDown size={15}/></button><button type="button" className="admin-icon-button" aria-label={labels.removeLink} onClick={() => update(artist.id, { socials: artist.socials.filter((item) => item.id !== social.id) })}><X size={15}/></button></div>
      </div>;
    })}
  </section>;
}

function renderIcon(name: string) { const Icon = icons[name as keyof typeof icons] || Link2; return <Icon size={16}/>; }
function normalizeUrl(value: string) { if (!value.trim()) return ""; try { return new URL(value.trim()).href; } catch { return value.trim(); } }
function fileAsDataUrl(file: File) { return new Promise<string>((resolve, reject) => { const reader = new FileReader(); reader.onload = () => resolve(String(reader.result)); reader.onerror = () => reject(new Error("Image read failed")); reader.readAsDataURL(file); }); }
function slugify(value: string) { return value.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, ""); }
function AdminField({ label, value, onChange, type = "text" }: { label: string; value: string; onChange: (value: string) => void; type?: "text" | "number" }) { return <label className="admin-field"><span>{label}</span><input type={type} value={value} min={type === "number" ? 0 : undefined} onChange={(event) => onChange(event.target.value)}/></label>; }
function LocalizedField({ label, value, locale, onChange, multiline }: { label: string; value: LocalizedText; locale: "es" | "en"; onChange: (value: LocalizedText) => void; multiline?: boolean }) { return <label className="admin-field"><span>{label} · {locale.toUpperCase()}</span>{multiline ? <textarea rows={3} value={value?.[locale] || ""} onChange={(event) => onChange({ ...value, [locale]: event.target.value })}/> : <input value={value?.[locale] || ""} onChange={(event) => onChange({ ...value, [locale]: event.target.value })}/>}</label>; }
