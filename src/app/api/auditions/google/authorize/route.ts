import { randomBytes, createHash } from "node:crypto";
import { readLocalGoogleDriveSecrets } from "@/lib/google-drive";
import { getGoogleOAuthRedirectUri, getRequestOrigin } from "@/lib/google-oauth-config";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
const callbackPath = "/api/auditions/google/callback/";
const authorizePath = "/api/auditions/google/authorize/";
const normalizePath = (value: string) => value.length > 1 ? value.replace(/\/+$/, "") : value;

function failure(message: string, status: number) {
  return new Response(message, { status, headers: { "Content-Type": "text/plain; charset=utf-8", "Cache-Control": "no-store", "Referrer-Policy": "no-referrer" } });
}

export async function GET(request: Request) {
  const clientId = process.env.GOOGLE_CLIENT_ID;
  const clientSecret = process.env.GOOGLE_CLIENT_SECRET;
  const redirectUriValue = await getGoogleOAuthRedirectUri(request);
  if (!clientId || !clientSecret || !redirectUriValue) return failure("Google OAuth server configuration is incomplete.", 503);

  let configuredRedirectUri: URL;
  try { configuredRedirectUri = new URL(redirectUriValue); } catch { return failure("GOOGLE_OAUTH_REDIRECT_URI must be an absolute URL.", 500); }
  const requestUrl = new URL(request.url);
  const requestOrigin = getRequestOrigin(request);
  if (requestUrl.pathname !== authorizePath) return failure("Use the canonical authorization route with a trailing slash.", 404);
  const pathMatches = normalizePath(configuredRedirectUri.pathname) === normalizePath(callbackPath);
  const originMatches = configuredRedirectUri.origin === requestOrigin.origin;
  const hostMatches = configuredRedirectUri.hostname === requestOrigin.hostname;
  const portMatches = configuredRedirectUri.port === requestOrigin.port;
  const protocolMatches = configuredRedirectUri.protocol === requestOrigin.protocol;
  const classifyLocalHost = (hostname: string) => hostname === "127.0.0.1" ? "127.0.0.1" : hostname === "localhost" ? "localhost" : "other";
  const schemeAllowed = configuredRedirectUri.protocol === "https:" || ["localhost", "127.0.0.1"].includes(configuredRedirectUri.hostname);
  if (!pathMatches || !originMatches || !schemeAllowed) {
    const detail = `Callback mismatch (path=${pathMatches ? "ok" : "wrong"}, host=${hostMatches ? "ok" : "wrong"}, configuredHost=${classifyLocalHost(configuredRedirectUri.hostname)}, requestHost=${classifyLocalHost(requestOrigin.hostname)}, port=${portMatches ? "ok" : "wrong"}, protocol=${protocolMatches ? "ok" : "wrong"}, scheme=${schemeAllowed ? "ok" : "wrong"}).`;
    return failure(process.env.NODE_ENV === "production" ? "The configured Google callback must match this host and the registered callback route." : detail, 400);
  }
  // Always send Google to the canonical Next.js route, with its configured trailing slash.
  const redirectUri = new URL(callbackPath, configuredRedirectUri.origin);

  const isLocal = process.env.NODE_ENV !== "production" && ["localhost", "127.0.0.1"].includes(redirectUri.hostname);
  if (isLocal && (await readLocalGoogleDriveSecrets()).GOOGLE_REFRESH_TOKEN) return failure("Google Drive ya está conectado. Desconecta primero si necesitas volver a autorizar.", 409);
  if (!isLocal && (!process.env.GOOGLE_REFRESH_TOKEN || !process.env.GOOGLE_DRIVE_ROOT_FOLDER_ID)) {
    const missing = [!process.env.GOOGLE_REFRESH_TOKEN && "GOOGLE_REFRESH_TOKEN", !process.env.GOOGLE_DRIVE_ROOT_FOLDER_ID && "GOOGLE_DRIVE_ROOT_FOLDER_ID"].filter(Boolean).join(", ");
    return failure(`Cloudflare Workers no puede persistir los tokens nuevos. Configura primero estas variables protegidas: ${missing}.`, 409);
  }

  const state = randomBytes(32).toString("base64url");
  const verifier = randomBytes(48).toString("base64url");
  const challenge = createHash("sha256").update(verifier).digest("base64url");
  const authorization = new URL("https://accounts.google.com/o/oauth2/v2/auth");
  authorization.search = new URLSearchParams({
    client_id: clientId,
    redirect_uri: redirectUri.href,
    response_type: "code",
    scope: "openid email https://www.googleapis.com/auth/drive.file",
    access_type: "offline",
    prompt: "select_account consent",
    login_hint: "pinknoiselabels@gmail.com",
    include_granted_scopes: "true",
    state,
    code_challenge: challenge,
    code_challenge_method: "S256",
  }).toString();

  const secure = redirectUri.protocol === "https:" ? "; Secure" : "";
  const cookieOptions = `; HttpOnly; SameSite=Lax; Path=/api/auditions/google; Max-Age=600${secure}`;
  const headers = new Headers({ Location: authorization.href, "Cache-Control": "no-store", "Referrer-Policy": "no-referrer" });
  headers.append("Set-Cookie", `pink_noise_oauth_state=${state}${cookieOptions}`);
  headers.append("Set-Cookie", `pink_noise_oauth_verifier=${verifier}${cookieOptions}`);
  return new Response(null, { status: 302, headers });
}
