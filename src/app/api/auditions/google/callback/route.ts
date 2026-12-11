import { timingSafeEqual } from "node:crypto";
import { writeFile } from "node:fs/promises";
import { join } from "node:path";
import { assertOwnerAccount, createPrivateAuditionsRoot, readLocalGoogleDriveSecrets } from "@/lib/google-drive";
import { getGoogleOAuthRedirectUri, getRequestOrigin } from "@/lib/google-oauth-config";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
const callbackPath = "/api/auditions/google/callback/";
const credentialFile = join(process.cwd(), ".env.google-drive.local");
const normalizePath = (value: string) => value.length > 1 ? value.replace(/\/+$/, "") : value;

function cookies(request: Request) {
  return Object.fromEntries((request.headers.get("cookie") || "").split(";").map((part) => part.trim()).filter(Boolean).map((part) => {
    const separator = part.indexOf("=");
    return separator < 0 ? ["", ""] : [part.slice(0, separator), part.slice(separator + 1)];
  }));
}

function adminRedirect(request: Request, result: string) {
  const secure = process.env.NODE_ENV === "production" ? "; Secure" : "";
  const headers = new Headers({
    "Cache-Control": "no-store",
    "Referrer-Policy": "no-referrer",
    Location: new URL(`/admin/?tab=auditions&googleDrive=${encodeURIComponent(result)}`, getRequestOrigin(request)).href,
  });
  headers.append("Set-Cookie", `pink_noise_oauth_state=; HttpOnly; SameSite=Lax; Path=/api/auditions/google; Max-Age=0${secure}`);
  headers.append("Set-Cookie", `pink_noise_oauth_verifier=; HttpOnly; SameSite=Lax; Path=/api/auditions/google; Max-Age=0${secure}`);
  return new Response(null, { status: 303, headers });
}

function constantTimeMatch(left: string, right: string) {
  if (!left || !right || left.length !== right.length) return false;
  return timingSafeEqual(Buffer.from(left), Buffer.from(right));
}

export async function GET(request: Request) {
  const requestUrl = new URL(request.url);
  const redirectUriValue = await getGoogleOAuthRedirectUri(request);
  const clientId = process.env.GOOGLE_CLIENT_ID;
  const clientSecret = process.env.GOOGLE_CLIENT_SECRET;
  if (!redirectUriValue || !clientId || !clientSecret) return adminRedirect(request, "configuration-error");
  let redirectUri: URL;
  try { redirectUri = new URL(redirectUriValue); } catch { return adminRedirect(request, "configuration-error"); }
  if (normalizePath(redirectUri.pathname) !== normalizePath(callbackPath) || normalizePath(requestUrl.pathname) !== normalizePath(callbackPath) || redirectUri.origin !== getRequestOrigin(request).origin) return adminRedirect(request, "callback-mismatch");

  const cookie = cookies(request);
  const state = requestUrl.searchParams.get("state") || "";
  const verifier = cookie.pink_noise_oauth_verifier || "";
  if (!constantTimeMatch(state, cookie.pink_noise_oauth_state || "") || verifier.length < 43) return adminRedirect(request, "session-error");
  if (requestUrl.searchParams.has("error")) return adminRedirect(request, "cancelled");
  const code = requestUrl.searchParams.get("code");
  if (!code) return adminRedirect(request, "authorization-error");

  try {
    const tokenResponse = await fetch("https://oauth2.googleapis.com/token", {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({ code, client_id: clientId, client_secret: clientSecret, redirect_uri: redirectUri.href, grant_type: "authorization_code", code_verifier: verifier }),
      cache: "no-store",
    });
    const tokens = await tokenResponse.json() as { access_token?: string; refresh_token?: string; scope?: string };
    if (!tokenResponse.ok || !tokens.access_token) return adminRedirect(request, "authorization-error");
    if (!tokens.scope?.split(" ").includes("https://www.googleapis.com/auth/drive.file")) return adminRedirect(request, "scope-error");
    try { await assertOwnerAccount(tokens.access_token); }
    catch { return adminRedirect(request, "wrong-account"); }

    const localHost = ["localhost", "127.0.0.1"].includes(redirectUri.hostname);
    if (process.env.NODE_ENV !== "production" && localHost) {
      if (!tokens.refresh_token) return adminRedirect(request, "refresh-token-missing");
      const existing = await readLocalGoogleDriveSecrets();
      if (existing.GOOGLE_REFRESH_TOKEN) return adminRedirect(request, "already-connected");
      const rootFolderId = existing.GOOGLE_DRIVE_ROOT_FOLDER_ID || await createPrivateAuditionsRoot(tokens.access_token);
      const contents = `GOOGLE_REFRESH_TOKEN=${tokens.refresh_token}\nGOOGLE_DRIVE_ROOT_FOLDER_ID=${rootFolderId}\n`;
      try { await writeFile(credentialFile, contents, { flag: existing.GOOGLE_DRIVE_ROOT_FOLDER_ID ? "w" : "wx", mode: 0o600 }); }
      catch (error) {
        if ((error as NodeJS.ErrnoException).code === "EEXIST") return adminRedirect(request, "already-connected");
        throw error;
      }
      return adminRedirect(request, "connected");
    }

    return adminRedirect(request, "hosted-storage-required");
  } catch {
    return adminRedirect(request, "authorization-error");
  }
}
