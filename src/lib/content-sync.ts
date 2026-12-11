import { getCloudflareContext } from "@opennextjs/cloudflare";
import { migrateSiteContent, type MediaAsset, type SiteContent } from "@/data/site-content";

declare global {
  interface CloudflareEnv {
    PN_CONTENT_KV?: ContentKvBinding;
    PN_ADMIN_PASSWORD?: string;
  }
}

export const CONTENT_KEY = "content:published";
export const CONTENT_VERSION_PREFIX = "content:versions:";
export const MEDIA_PREFIX = "media:";
const MAX_REQUEST_BYTES = 28 * 1024 * 1024;
const MAX_IMAGE_BYTES = 8 * 1024 * 1024;
const IMAGE_TYPES = new Set(["image/png", "image/jpeg", "image/webp", "image/gif", "image/avif"]);

export interface ContentKvBinding {
  get(key: string, options?: { type?: "json" | "arrayBuffer" }): Promise<unknown>;
  put(key: string, value: string | ArrayBuffer | ArrayBufferView): Promise<void>;
}

export type ContentBindings = CloudflareEnv & Record<string, unknown>;
export type ContentSnapshot = { content: SiteContent; revision: string; updatedAt: string };
type StoredMedia = { mimeType: string; name: string; data: string };

export async function getContentBindings() {
  const context = await getCloudflareContext({ async: true });
  return context.env as ContentBindings;
}

export async function getInitialPublicContent(): Promise<SiteContent | null> {
  try {
    const env = await getContentBindings();
    const snapshot = await getCurrentSnapshot(env);
    return snapshot ? publicSnapshot(snapshot).content : null;
  } catch {
    // A local Next.js build has no live Worker bindings. Production requests
    // render from KV whenever the configured binding is available.
    return null;
  }
}

export function missingContentConfig(env: ContentBindings) {
  const missing: string[] = [];
  if (!env.PN_CONTENT_KV) missing.push("PN_CONTENT_KV binding");
  if (!env.PN_ADMIN_PASSWORD) missing.push("PN_ADMIN_PASSWORD secret");
  return missing;
}

export async function getCurrentSnapshot(env: ContentBindings): Promise<ContentSnapshot | null> {
  if (!env.PN_CONTENT_KV) throw new Error("missing-content-binding");
  const value = await env.PN_CONTENT_KV.get(CONTENT_KEY, { type: "json" });
  if (!value) return null;
  if (!isSnapshot(value)) throw new Error("invalid-shared-content");
  return value;
}

export function isSnapshot(value: unknown): value is ContentSnapshot {
  if (!value || typeof value !== "object") return false;
  const row = value as Partial<ContentSnapshot>;
  return typeof row.revision === "string" && typeof row.updatedAt === "string" && !!migrateSiteContent(row.content);
}

export function publicSnapshot(snapshot: ContentSnapshot): ContentSnapshot {
  const content = structuredClone(snapshot.content);
  content.artists = content.artists.filter((item) => item.status === "published");
  content.news = content.news.filter((item) => item.status === "published");
  content.projects = content.projects.filter((item) => item.status === "published");
  content.releases = content.releases.filter((item) => item.status === "published");
  content.auditions = {
    es: content.auditions.es.filter((item) => item.status === "published"),
    en: content.auditions.en.filter((item) => item.status === "published"),
  };
  const references = new Set([content.brand.logo, content.brand.icon]);
  for (const item of content.artists) references.add(item.image);
  for (const item of content.news) references.add(item.image);
  for (const item of content.projects) references.add(item.image);
  for (const item of content.releases) references.add(item.cover);
  for (const item of content.management) references.add(item.photo);
  const assetIds = new Set([...references].filter((ref) => ref.startsWith("asset://")).map((ref) => ref.slice("asset://".length)));
  content.assets = content.assets.filter((asset) => assetIds.has(asset.id));
  return { ...snapshot, content };
}

export function verifyAdminPassword(candidate: string, expected: string) {
  const a = new TextEncoder().encode(candidate);
  const b = new TextEncoder().encode(expected);
  let difference = a.length ^ b.length;
  const count = Math.max(a.length, b.length);
  for (let index = 0; index < count; index += 1) difference |= (a[index] || 0) ^ (b[index] || 0);
  return difference === 0;
}

export async function storeAsset(env: ContentBindings, asset: MediaAsset) {
  if (!env.PN_CONTENT_KV) throw new Error("missing-content-binding");
  if (!asset.dataUrl) return asset;
  const match = /^data:(image\/(?:png|jpeg|webp|gif|avif));base64,([A-Za-z0-9+/]+=*)$/.exec(asset.dataUrl);
  if (!match || !IMAGE_TYPES.has(match[1])) throw new Error("unsupported-image");
  const binary = atob(match[2]);
  if (binary.length > MAX_IMAGE_BYTES) throw new Error("image-too-large");
  const bytes = Uint8Array.from(binary, (character) => character.charCodeAt(0));
  const digest = new Uint8Array(await crypto.subtle.digest("SHA-256", bytes));
  const hash = Array.from(digest, (byte) => byte.toString(16).padStart(2, "0")).join("");
  const id = asset.id.replace(/[^a-zA-Z0-9_-]/g, "").slice(0, 120);
  if (!id) throw new Error("invalid-image-id");
  const key = `${MEDIA_PREFIX}${id}:${hash}`;
  // KV values are limited to 25 MiB. The editor caps raw images at 8 MiB, so
  // base64 plus the small metadata envelope stays comfortably within that cap.
  const stored: StoredMedia = { mimeType: match[1], name: safeFilename(asset.name), data: match[2] };
  await env.PN_CONTENT_KV.put(key, JSON.stringify(stored));
  return { id: asset.id, name: safeFilename(asset.name), mimeType: match[1], dataUrl: "", url: `/api/content/media/${id}/${hash}` } satisfies MediaAsset;
}

export async function getStoredMedia(env: ContentBindings, id: string, hash: string) {
  if (!env.PN_CONTENT_KV) return null;
  const value = await env.PN_CONTENT_KV.get(`${MEDIA_PREFIX}${id}:${hash}`, { type: "json" });
  if (!value || typeof value !== "object") return null;
  const asset = value as Partial<StoredMedia>;
  if (typeof asset.mimeType !== "string" || !IMAGE_TYPES.has(asset.mimeType) || typeof asset.data !== "string" || !/^[A-Za-z0-9+/]+=*$/.test(asset.data)) return null;
  const binary = atob(asset.data);
  const bytes = Uint8Array.from(binary, (character) => character.charCodeAt(0));
  return { bytes, mimeType: asset.mimeType };
}

export async function saveSharedContent(env: ContentBindings, raw: unknown, baseRevision: unknown) {
  if (!env.PN_CONTENT_KV) throw new Error("missing-storage-binding");
  if (baseRevision !== null && typeof baseRevision !== "string") throw new Error("invalid-revision");
  const current = await getCurrentSnapshot(env);
  const currentRevision = current?.revision ?? null;
  if (baseRevision !== currentRevision) return { conflict: true as const, current };
  const migrated = migrateSiteContent(raw);
  if (!migrated) throw new Error("invalid-content");

  const assets: MediaAsset[] = [];
  let totalBytes = 0;
  for (const asset of migrated.assets) {
    if (asset.dataUrl) {
      const match = /^data:image\/(?:png|jpeg|webp|gif|avif);base64,([A-Za-z0-9+/]+=*)$/.exec(asset.dataUrl);
      if (!match) throw new Error("unsupported-image");
      totalBytes += Math.floor(match[1].length * 0.75);
      if (totalBytes > MAX_REQUEST_BYTES) throw new Error("content-too-large");
      assets.push(await storeAsset(env, asset));
    } else {
      assets.push({ ...asset, dataUrl: "" });
    }
  }
  const portableContent = { ...migrated, assets };
  const snapshot: ContentSnapshot = {
    content: portableContent,
    revision: crypto.randomUUID(),
    updatedAt: new Date().toISOString(),
  };
  const serialized = JSON.stringify(snapshot);
  if (new TextEncoder().encode(serialized).byteLength > 25 * 1024 * 1024) throw new Error("content-too-large");
  // KV has no compare-and-swap primitive. The revision check is optimistic;
  // retain each accepted version for recovery, then verify the head write.
  // Concurrent writers are rechecked against the latest visible revision and
  // clients receive 409 when their base revision is stale.
  await env.PN_CONTENT_KV.put(`${CONTENT_VERSION_PREFIX}${snapshot.revision}`, serialized);
  const latest = await getCurrentSnapshot(env);
  if ((latest?.revision ?? null) !== currentRevision) return { conflict: true as const, current: latest };
  await env.PN_CONTENT_KV.put(CONTENT_KEY, serialized);
  const written = await getCurrentSnapshot(env);
  if (written?.revision !== snapshot.revision) return { conflict: true as const, current: written };
  return { conflict: false as const, snapshot };
}

export function jsonResponse(data: unknown, status = 200) {
  return Response.json(data, { status, headers: { "Cache-Control": "no-store, no-cache, must-revalidate", Pragma: "no-cache", "X-Content-Type-Options": "nosniff" } });
}

export function safeFilename(name: string) {
  return name.replace(/[\r\n\\/\0]/g, "_").slice(0, 180) || "image";
}

export const MAX_CONTENT_REQUEST_BYTES = MAX_REQUEST_BYTES;
