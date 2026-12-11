import { getContentBindings, getStoredMedia, jsonResponse } from "@/lib/content-sync";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(_request: Request, context: { params: Promise<{ path: string[] }> }) {
  try {
    const { path } = await context.params;
    const [id, hash, ...extra] = path;
    if (extra.length || !/^[a-zA-Z0-9_-]{1,120}$/.test(id || "") || !/^[a-f0-9]{64}$/.test(hash || "")) return jsonResponse({ error: "not-found" }, 404);
    const env = await getContentBindings();
    const object = await getStoredMedia(env, id, hash);
    if (!object) return jsonResponse({ error: "not-found" }, 404);
    const headers = new Headers({
      "Cache-Control": "public, max-age=31536000, immutable",
      "X-Content-Type-Options": "nosniff",
      "Content-Security-Policy": "default-src 'none'; sandbox",
      ETag: `"${hash}"`,
    });
    headers.set("Content-Type", object.mimeType);
    return new Response(object.bytes, { headers });
  } catch {
    return jsonResponse({ error: "media-unavailable" }, 503);
  }
}
