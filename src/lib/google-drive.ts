import "server-only";
import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { getGoogleOAuthRedirectUri } from "@/lib/google-oauth-config";

export type GoogleDriveConfig = { clientId: string; clientSecret: string; redirectUri: string; refreshToken: string; rootFolderId: string };
const localSecretsFile = join(process.cwd(), ".env.google-drive.local");

export async function readLocalGoogleDriveSecrets() {
  if (process.env.NODE_ENV === "production") return {};
  try {
    const raw = await readFile(localSecretsFile, "utf8");
    return Object.fromEntries(raw.split(/\r?\n/).map((line) => line.trim()).filter((line) => line && !line.startsWith("#")).map((line) => {
      const separator = line.indexOf("=");
      return separator < 0 ? ["", ""] : [line.slice(0, separator), line.slice(separator + 1)];
    })) as Record<string, string>;
  } catch { return {}; }
}

export async function readGoogleDriveConfig(request?: Request): Promise<GoogleDriveConfig | null> {
  const local = await readLocalGoogleDriveSecrets();
  const read = (key: string) => process.env[key] || local[key] || "";
  const values = {
    clientId: read("GOOGLE_CLIENT_ID"),
    clientSecret: read("GOOGLE_CLIENT_SECRET"),
    redirectUri: await getGoogleOAuthRedirectUri(request),
    refreshToken: read("GOOGLE_REFRESH_TOKEN"),
    rootFolderId: read("GOOGLE_DRIVE_ROOT_FOLDER_ID"),
  };
  return Object.values(values).every(Boolean) ? values : null;
}

export async function getGoogleDriveConnectionStatus(request: Request) {
  const local = await readLocalGoogleDriveSecrets();
  const redirectUri = await getGoogleOAuthRedirectUri(request);
  const required = ["GOOGLE_CLIENT_ID", "GOOGLE_CLIENT_SECRET"];
  const missing = required.filter((key) => !process.env[key]);
  if (!redirectUri) missing.push("GOOGLE_OAUTH_REDIRECT_URI");

  const hasEnvironmentToken = Boolean(process.env.GOOGLE_REFRESH_TOKEN || process.env.GOOGLE_DRIVE_ROOT_FOLDER_ID);
  const localRefreshToken = local.GOOGLE_REFRESH_TOKEN || "";
  const localRootId = local.GOOGLE_DRIVE_ROOT_FOLDER_ID || "";
  const localConnection = Boolean(localRefreshToken && localRootId && !hasEnvironmentToken);
  const production = process.env.NODE_ENV === "production";
  if (production) {
    if (!process.env.GOOGLE_REFRESH_TOKEN) missing.push("GOOGLE_REFRESH_TOKEN");
    if (!process.env.GOOGLE_DRIVE_ROOT_FOLDER_ID) missing.push("GOOGLE_DRIVE_ROOT_FOLDER_ID");
  }

  const config = await readGoogleDriveConfig(request);
  if (config) {
    try {
      await exchangeRefreshToken(config);
      return {
        status: "connected" as const,
        missing: [],
        canConnect: false,
        canDisconnect: localConnection,
        persistence: localConnection ? "local-file" as const : "server-environment" as const,
        message: "",
      };
    } catch {
      return {
        status: "error" as const,
        missing: [],
        canConnect: localConnection,
        canDisconnect: localConnection,
        persistence: localConnection ? "local-file" as const : "server-environment" as const,
        message: "No se pudo validar la conexión con Google Drive. Desconecta y vuelve a conectar, o revisa las variables protegidas del servidor.",
      };
    }
  }

  const localCanConnect = !production && !localRefreshToken && missing.length === 0;
  return {
    status: missing.length ? "setup-required" as const : "disconnected" as const,
    missing: [...new Set(missing)],
    canConnect: localCanConnect,
    canDisconnect: localConnection,
    persistence: production ? "server-environment" as const : "local-file" as const,
    message: production
      ? "Cloudflare Workers no conserva archivos escritos durante una solicitud. Configura los secretos de Drive como variables protegidas para que la conexión persista y sea compartida por el sitio."
      : "La conexión local se guardará en un archivo privado ignorado por Git.",
  };
}

export async function revokeGoogleRefreshToken(refreshToken: string) {
  const response = await fetch("https://oauth2.googleapis.com/revoke", {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({ token: refreshToken }),
    cache: "no-store",
  });
  if (!response.ok) throw new Error("Google no pudo revocar la autorización.");
}

export async function exchangeRefreshToken(config: GoogleDriveConfig) {
  const response = await fetch("https://oauth2.googleapis.com/token", {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({ client_id: config.clientId, client_secret: config.clientSecret, refresh_token: config.refreshToken, grant_type: "refresh_token" }),
    cache: "no-store",
  });
  const data = await response.json() as { access_token?: string };
  if (!response.ok || !data.access_token) throw new Error("Google authorization is unavailable.");
  await assertOwnerAccount(data.access_token);
  return data.access_token;
}

export async function assertOwnerAccount(accessToken: string) {
  const response = await fetch("https://www.googleapis.com/oauth2/v2/userinfo", { headers: { Authorization: `Bearer ${accessToken}` }, cache: "no-store" });
  const profile = await response.json() as { email?: string; verified_email?: boolean };
  if (!response.ok || profile.email?.toLowerCase() !== "pinknoiselabels@gmail.com" || profile.verified_email !== true) throw new Error("Google authorization is not for the owner account.");
}

export async function createPrivateAuditionsRoot(accessToken: string) {
  const response = await fetch("https://www.googleapis.com/drive/v3/files?fields=id", {
    method: "POST",
    headers: { Authorization: `Bearer ${accessToken}`, "Content-Type": "application/json" },
    body: JSON.stringify({ name: "PINK NOISE AUDITIONS", mimeType: "application/vnd.google-apps.folder" }),
    cache: "no-store",
  });
  const data = await response.json() as { id?: string };
  if (!response.ok || !data.id) throw new Error("Could not create the private Google Drive root folder.");
  return data.id;
}
