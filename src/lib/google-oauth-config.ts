import "server-only";
import { readFile } from "node:fs/promises";
import { join } from "node:path";

function parseRedirectUri(contents: string) {
  const match = contents.match(/^\s*GOOGLE_OAUTH_REDIRECT_URI\s*=\s*(.*?)\s*$/m);
  if (!match) return "";
  const value = match[1];
  return value.length >= 2 && ((value.startsWith('"') && value.endsWith('"')) || (value.startsWith("'") && value.endsWith("'"))) ? value.slice(1, -1) : value;
}

export async function getGoogleOAuthRedirectUri(request?: Request) {
  // In development, derive the callback host from the host the administrator
  // actually opened. This prevents localhost and 127.0.0.1 from being mixed.
  if (request && process.env.NODE_ENV !== "production") {
    const origin = getRequestOrigin(request);
    if (["localhost", "127.0.0.1"].includes(origin.hostname)) {
      return new URL("/api/auditions/google/callback/", origin).href;
    }
  }
  if (process.env.NODE_ENV !== "production") {
    try {
      const value = parseRedirectUri(await readFile(join(process.cwd(), ".env.local"), "utf8"));
      if (value) return value;
    } catch { /* Fall back to the current process environment when no local file is present. */ }
  }
  return process.env.GOOGLE_OAUTH_REDIRECT_URI || "";
}

export function getRequestOrigin(request: Request) {
  const fallback = new URL(request.url);
  const forwardedHost = request.headers.get("x-forwarded-host")?.split(",")[0]?.trim();
  const host = forwardedHost || request.headers.get("host")?.split(",")[0]?.trim();
  const forwardedProtocol = request.headers.get("x-forwarded-proto")?.split(",")[0]?.trim();
  const protocol = forwardedProtocol || fallback.protocol.slice(0, -1);
  if (!host || !["http", "https"].includes(protocol)) return fallback;
  try { return new URL(`${protocol}://${host}`); }
  catch { return fallback; }
}
