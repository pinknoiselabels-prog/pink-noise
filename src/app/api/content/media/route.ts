import { getContentBindings, jsonResponse, missingContentConfig, storeAsset, verifyAdminPassword } from "@/lib/content-sync";
import type { MediaAsset } from "@/data/site-content";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
const MAX_IMAGE_BYTES = 8 * 1024 * 1024;
const allowedTypes = new Set(["image/png", "image/jpeg", "image/webp", "image/gif", "image/avif"]);

export async function POST(request: Request) {
  try {
    const env = await getContentBindings();
    const missing = missingContentConfig(env);
    if (missing.length) return jsonResponse({ error: "sync-not-configured", missing }, 503);
    if (!verifyAdminPassword(request.headers.get("x-pn-admin-password") || "", env.PN_ADMIN_PASSWORD!)) return jsonResponse({ error: "unauthorized" }, 401);
    const form = await request.formData();
    const file = form.get("file");
    if (!(file instanceof File)) return jsonResponse({ error: "image-required" }, 400);
    if (!allowedTypes.has(file.type)) return jsonResponse({ error: "unsupported-image" }, 400);
    if (file.size > MAX_IMAGE_BYTES) return jsonResponse({ error: "image-too-large" }, 413);
    const bytes = new Uint8Array(await file.arrayBuffer());
    let binary = "";
    for (let offset = 0; offset < bytes.length; offset += 0x8000) binary += String.fromCharCode(...bytes.subarray(offset, offset + 0x8000));
    const id = crypto.randomUUID();
    const asset: MediaAsset = { id, name: file.name, mimeType: file.type, dataUrl: `data:${file.type};base64,${btoa(binary)}` };
    const stored = await storeAsset(env, asset);
    return jsonResponse({ asset: stored }, 201);
  } catch (error) {
    const reason = error instanceof Error ? error.message : "unknown";
    if (reason === "unsupported-image" || reason === "invalid-image-id") return jsonResponse({ error: reason }, 400);
    if (reason === "image-too-large") return jsonResponse({ error: reason }, 413);
    return jsonResponse({ error: "media-upload-failed" }, 503);
  }
}
