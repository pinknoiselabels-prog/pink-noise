import { getContentBindings, getCurrentSnapshot, jsonResponse, missingContentConfig } from "@/lib/content-sync";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const env = await getContentBindings();
    const missing = missingContentConfig(env);
    const storageReady = !!env.PN_CONTENT_KV;
    const snapshot = storageReady ? await getCurrentSnapshot(env) : null;
    return jsonResponse({ configured: missing.length === 0, storageReady, hasContent: !!snapshot, revision: snapshot?.revision ?? null, updatedAt: snapshot?.updatedAt ?? null, missing });
  } catch {
    return jsonResponse({ configured: false, storageReady: false, hasContent: false, revision: null, updatedAt: null, missing: ["Cloudflare runtime bindings"] }, 503);
  }
}
