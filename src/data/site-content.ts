import type es from "@/i18n/es";
import type en from "@/i18n/en";
import type { Locale } from "@/i18n/config";
import bundledContent from "./site-content.json";

export type LocalizedText = Record<Locale, string>;
export type MediaAsset = { id: string; name: string; mimeType: string; dataUrl: string; url?: string };
export type PublishStatus = "published" | "draft" | "hidden";
export type ArtistSocialPlatform = "instagram" | "tiktok" | "youtube" | "x" | "spotify" | "apple-music" | "soundcloud" | "facebook" | "website" | "custom";
export type ArtistSocialLink = { id: string; platform: ArtistSocialPlatform; label: string; url: string; icon: string };
export type ArtistCrop = { x: number; y: number; zoom: number };
export type ArtistEntry = { id: string; slug: string; name: LocalizedText; realName: LocalizedText; description: LocalizedText; additionalInfo: LocalizedText; role: LocalizedText; unit: LocalizedText; image: string; imageOriginal: string; crop: ArtistCrop; socials: ArtistSocialLink[]; order: number; status: PublishStatus };
export type NewsEntry = { id: string; slug: string; date: string; title: LocalizedText; summary: LocalizedText; body: LocalizedText; image: string; status: PublishStatus };
export type ProjectProgressStatus = "in-progress" | "cancelled" | "remade" | "published";
export type ProjectEntry = { id: string; slug: string; title: LocalizedText; summary: LocalizedText; body: LocalizedText; image: string; unit: string; originalSong: string; progressStatus: ProjectProgressStatus; status: PublishStatus };
export type FontFamilyKey = "syne" | "oswald" | "halant" | "nunito";
export type AuditionEntry = { id: string; title: LocalizedText; date: LocalizedText; requirements: LocalizedText; description: LocalizedText; instructions: LocalizedText; link: string; status: PublishStatus };
export type AuditionSpecialty = { id: string; name: LocalizedText };
export type AuditionCall = { id: string; title: LocalizedText; enabled: boolean; opensAt: string; closesAt: string; requirements: LocalizedText; instructions: LocalizedText; specialties: AuditionSpecialty[] };
export type AuditionProgram = { minimumAge: number; privacyNotice: LocalizedText; voiceCalls: AuditionCall[]; staffCalls: AuditionCall[] };
export type ReleaseEntry = { id: string; title: string; originalSong: string; originalArtist: string; productionType: LocalizedText; date: string; cover: string; description: LocalizedText; credits: LocalizedText; listenUrl: string; status: PublishStatus; featured: boolean; history: "first" | "known" | "latest" | "" };
export type ManagementEntry = { id: string; name: string; category: "former" | "current"; role: LocalizedText; photo: string; bio: LocalizedText; period: string; socials: Array<{ id: string; label: string; url: string }> };
export type ContactInfo = { email: string; socials: Array<{ id: string; label: string; url: string }> };
export type SiteContent = {
  schemaVersion: 2;
  brand: { logo: string; icon: string };
  typography: { display: FontFamilyKey; body: FontFamilyKey };
  translations: { es: typeof es; en: typeof en };
  artists: ArtistEntry[];
  news: NewsEntry[];
  projects: ProjectEntry[];
  releases: ReleaseEntry[];
  management: ManagementEntry[];
  auditions: Record<Locale, AuditionEntry[]>;
  auditionProgram: AuditionProgram;
  contact: Record<Locale, ContactInfo>;
  featured: Record<Locale, { artists: string[]; news: string[]; projects: string[] }>;
  assets: MediaAsset[];
};

export const CONTENT_STORAGE_KEY = "pink-noise-content-v1";
export const defaultContent = bundledContent as unknown as SiteContent;

export const defaultTypography: SiteContent["typography"] = { display: "oswald", body: "nunito" };

export const defaultAuditionProgram: AuditionProgram = {
  minimumAge: 15,
  privacyNotice: { es: "", en: "" },
  voiceCalls: [],
  staffCalls: [],
};

export function normalizeAuditionProgram(value: unknown): AuditionProgram {
  if (!value || typeof value !== "object") return structuredClone(defaultAuditionProgram);
  const source = value as Partial<AuditionProgram>;
  const localized = (text: unknown): LocalizedText => {
    const pair = text && typeof text === "object" ? text as Partial<LocalizedText> : {};
    return { es: typeof pair.es === "string" ? pair.es : "", en: typeof pair.en === "string" ? pair.en : "" };
  };
  const normalizeCalls = (calls: unknown): AuditionCall[] => Array.isArray(calls) ? calls.filter((call): call is AuditionCall => !!call && typeof call === "object").map((call, index) => ({
    id: typeof call.id === "string" && call.id ? call.id : `call-${index + 1}`,
    title: localized(call.title), enabled: call.enabled === true,
    opensAt: typeof call.opensAt === "string" ? call.opensAt : "",
    closesAt: typeof call.closesAt === "string" ? call.closesAt : "",
    requirements: localized(call.requirements), instructions: localized(call.instructions),
    specialties: Array.isArray(call.specialties) ? call.specialties.filter((item): item is AuditionSpecialty => !!item && typeof item === "object").map((item, itemIndex) => ({ id: typeof item.id === "string" && item.id ? item.id : `specialty-${itemIndex + 1}`, name: localized(item.name) })) : [],
  })) : [];
  const age = Number(source.minimumAge);
  return {
    minimumAge: Number.isFinite(age) ? Math.max(15, Math.min(100, Math.floor(age))) : 15,
    privacyNotice: localized(source.privacyNotice),
    voiceCalls: normalizeCalls(source.voiceCalls),
    staffCalls: normalizeCalls(source.staffCalls),
  };
}

const socialPlatforms: ArtistSocialPlatform[] = ["instagram", "tiktok", "youtube", "x", "spotify", "apple-music", "soundcloud", "facebook", "website", "custom"];
function toLocalizedText(value: unknown): LocalizedText {
  if (typeof value === "string") return { es: value, en: "" };
  if (value && typeof value === "object") {
    const pair = value as Partial<LocalizedText>;
    return { es: typeof pair.es === "string" ? pair.es : "", en: typeof pair.en === "string" ? pair.en : "" };
  }
  return { es: "", en: "" };
}
function normalizeArtist(value: ArtistEntry, index: number): ArtistEntry {
  const raw = value as ArtistEntry & { unit?: unknown; socials?: Array<Partial<ArtistSocialLink>>; crop?: Partial<ArtistCrop> };
  const crop = raw.crop || {};
  return {
    ...raw,
    slug: typeof raw.slug === "string" ? raw.slug : "",
    name: toLocalizedText(raw.name),
    realName: toLocalizedText(raw.realName),
    description: toLocalizedText(raw.description),
    additionalInfo: toLocalizedText(raw.additionalInfo),
    role: toLocalizedText(raw.role),
    unit: toLocalizedText(raw.unit),
    image: typeof raw.image === "string" ? raw.image : "",
    imageOriginal: typeof raw.imageOriginal === "string" ? raw.imageOriginal : (typeof raw.image === "string" ? raw.image : ""),
    crop: { x: Number.isFinite(crop.x) ? Number(crop.x) : 0, y: Number.isFinite(crop.y) ? Number(crop.y) : 0, zoom: Number.isFinite(crop.zoom) ? Math.max(1, Math.min(3, Number(crop.zoom))) : 1 },
    socials: Array.isArray(raw.socials) ? raw.socials.map((social, socialIndex) => ({ id: typeof social.id === "string" && social.id ? social.id : `social-${index}-${socialIndex}`, platform: socialPlatforms.includes(social.platform as ArtistSocialPlatform) ? social.platform as ArtistSocialPlatform : "custom", label: typeof social.label === "string" ? social.label : "", url: typeof social.url === "string" ? social.url : "", icon: typeof social.icon === "string" ? social.icon : "Link2" })) : [],
    order: Number.isFinite(raw.order) ? Number(raw.order) : index,
    status: raw.status === "published" || raw.status === "hidden" ? raw.status : "draft",
  };
}

export function isSiteContent(value: unknown): value is SiteContent {
  if (!value || typeof value !== "object") return false;
  const candidate = value as Partial<SiteContent>;
  const hasLocalePair = (entry: unknown): entry is Record<Locale, unknown> => !!entry && typeof entry === "object" && "es" in entry && "en" in entry;
  return candidate.schemaVersion === 2 && !!candidate.brand && typeof candidate.brand.logo === "string" && typeof candidate.brand.icon === "string" && hasLocalePair(candidate.translations) && !!candidate.translations.es?.home && !!candidate.translations.es?.pages && !!candidate.translations.en?.home && !!candidate.translations.en?.pages && Array.isArray(candidate.artists) && Array.isArray(candidate.news) && Array.isArray(candidate.projects) && Array.isArray(candidate.releases) && Array.isArray(candidate.management) && hasLocalePair(candidate.auditions) && Array.isArray(candidate.auditions.es) && Array.isArray(candidate.auditions.en) && hasLocalePair(candidate.contact) && !!candidate.contact.es && Array.isArray(candidate.contact.es.socials) && !!candidate.contact.en && Array.isArray(candidate.contact.en.socials) && hasLocalePair(candidate.featured) && !!candidate.featured.es && Array.isArray(candidate.featured.es.artists) && !!candidate.featured.en && Array.isArray(candidate.featured.en.artists) && Array.isArray(candidate.assets) && candidate.assets.every((asset) => typeof asset.id === "string" && typeof asset.name === "string" && typeof asset.mimeType === "string" && typeof asset.dataUrl === "string");
}

export function migrateSiteContent(value: unknown): SiteContent | null {
  if (!value || typeof value !== "object") return null;
  const candidate = value as Partial<SiteContent> & { schemaVersion?: number };
  if (candidate.schemaVersion === 2) {
    if (!isSiteContent(candidate)) return null;
    return {
      ...candidate,
      typography: normalizeTypography(candidate.typography),
      artists: candidate.artists.map(normalizeArtist),
      news: candidate.news.map((item) => ({ ...item, image: typeof item.image === "string" ? item.image : "", body: toLocalizedText(item.body) })),
      projects: candidate.projects.map((item) => ({ ...item, originalSong: typeof item.originalSong === "string" ? item.originalSong : "", progressStatus: normalizeProjectProgress(item.progressStatus), image: typeof item.image === "string" ? item.image : "", body: toLocalizedText(item.body) })),
      auditionProgram: normalizeAuditionProgram((candidate as Partial<SiteContent>).auditionProgram),
    };
  }
  if (candidate.schemaVersion !== 1 || !candidate.brand || !candidate.translations) return null;
  const merged = {
    ...defaultContent,
    ...candidate,
    schemaVersion: 2,
    typography: normalizeTypography(candidate.typography),
    artists: (candidate.artists || []).map((item, index) => normalizeArtist({ ...item, status: item.status || "published" } as ArtistEntry, index)),
    news: (candidate.news || []).map((item) => ({ ...item, status: item.status || "published" })),
    projects: (candidate.projects || []).map((item) => ({ ...item, unit: item.unit || "", originalSong: item.originalSong || "", progressStatus: normalizeProjectProgress(item.progressStatus), status: item.status || "published" })),
    auditions: Object.fromEntries((Object.entries(candidate.auditions || defaultContent.auditions) as Array<[Locale, AuditionEntry[]]>).map(([locale, items]) => [locale, items.map((item) => ({ ...item, instructions: item.instructions || { es: "", en: "" }, link: item.link || "", status: item.status || "published" }))])) as Record<Locale, AuditionEntry[]>,
    auditionProgram: normalizeAuditionProgram((candidate as Partial<SiteContent>).auditionProgram),
  } as SiteContent;
  return isSiteContent(merged) ? merged : null;
}

function normalizeTypography(value: unknown): SiteContent["typography"] {
  const source = value && typeof value === "object" ? value as Partial<SiteContent["typography"]> : {};
  const allowed: FontFamilyKey[] = ["syne", "oswald", "halant", "nunito"];
  return {
    display: allowed.includes(source.display as FontFamilyKey) ? source.display as FontFamilyKey : defaultTypography.display,
    body: allowed.includes(source.body as FontFamilyKey) ? source.body as FontFamilyKey : defaultTypography.body,
  };
}

function normalizeProjectProgress(value: unknown): ProjectProgressStatus {
  return value === "cancelled" || value === "remade" || value === "published" ? value : "in-progress";
}

export function resolveMedia(ref: string, assets: MediaAsset[]) {
  const source = ref.startsWith("asset://") ? (() => { const asset = assets.find((item) => item.id === ref.slice("asset://".length)); return asset?.dataUrl || asset?.url || ""; })() : ref;
  return source;
}
