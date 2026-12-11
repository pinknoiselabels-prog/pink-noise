import { getContentBindings, jsonResponse, MAX_CONTENT_REQUEST_BYTES, missingContentConfig, getCurrentSnapshot, publicSnapshot, saveSharedContent, verifyAdminPassword } from "@/lib/content-sync";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  try {
    const env = await getContentBindings();
    const missing = missingContentConfig(env);
    if (missing.some((item) => item.endsWith("binding"))) return jsonResponse({ error: "storage-not-configured", missing }, 503);
    const snapshot = await getCurrentSnapshot(env);
    if (!snapshot) return jsonResponse({ error: "shared-content-not-created", missing }, 404);
    const adminScope = new URL(request.url).searchParams.get("scope") === "admin";
    if (adminScope) {
      if (!env.PN_ADMIN_PASSWORD) return jsonResponse({ error: "admin-password-not-configured", missing: ["PN_ADMIN_PASSWORD secret"] }, 503);
      if (!verifyAdminPassword(request.headers.get("x-pn-admin-password") || "", env.PN_ADMIN_PASSWORD)) return jsonResponse({ error: "unauthorized" }, 401);
      return jsonResponse(snapshot);
    }
    return jsonResponse(publicSnapshot(snapshot));
  } catch {
    return jsonResponse({ error: "shared-content-unavailable" }, 503);
  }
}

export async function POST(request: Request) {
  try {
    const env = await getContentBindings();
    const missing = missingContentConfig(env);
    if (missing.length) return jsonResponse({ error: "sync-not-configured", missing }, 503);
    if (!verifyAdminPassword(request.headers.get("x-pn-admin-password") || "", env.PN_ADMIN_PASSWORD!)) {
      return jsonResponse({ error: "unauthorized" }, 401);
    }
    const rawBody = await request.text();
    if (new TextEncoder().encode(rawBody).byteLength > MAX_CONTENT_REQUEST_BYTES) return jsonResponse({ error: "content-too-large" }, 413);
    const body = JSON.parse(rawBody) as { content?: unknown; baseRevision?: unknown };
    const result = await saveSharedContent(env, body.content, body.baseRevision);
    if (result.conflict) return jsonResponse({ error: "revision-conflict", current: result.current }, 409);
    return jsonResponse(result.snapshot);
  } catch (error) {
    const reason = error instanceof Error ? error.message : "unknown";
    const status = reason === "invalid-content" || reason === "invalid-revision" || reason.startsWith("unsupported-image") || reason.startsWith("invalid-image") ? 400
      : reason === "image-too-large" || reason === "content-too-large" ? 413 : 503;
    return jsonResponse({ error: status === 400 ? reason : status === 413 ? reason : "shared-content-unavailable" }, status);
  }
}
