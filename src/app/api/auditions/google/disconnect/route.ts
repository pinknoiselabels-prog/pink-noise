import { unlink, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { readLocalGoogleDriveSecrets, revokeGoogleRefreshToken } from "@/lib/google-drive";
import { getRequestOrigin } from "@/lib/google-oauth-config";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
const credentialFile = join(process.cwd(), ".env.google-drive.local");

function json(status: number, body: Record<string, unknown>) {
  return Response.json(body, { status, headers: { "Cache-Control": "no-store", "Referrer-Policy": "no-referrer" } });
}

export async function POST(request: Request) {
  const origin = request.headers.get("origin");
  if (!origin || origin !== getRequestOrigin(request).origin) return json(403, { error: "La solicitud debe originarse desde el panel de PINK NOISE." });
  if (process.env.NODE_ENV === "production") {
    return json(409, { error: "Cloudflare Workers no permite borrar variables de entorno desde una función. Retira o actualiza GOOGLE_REFRESH_TOKEN y GOOGLE_DRIVE_ROOT_FOLDER_ID desde la configuración protegida del proyecto." });
  }
  if (process.env.GOOGLE_REFRESH_TOKEN) {
    return json(409, { error: "La conexión usa GOOGLE_REFRESH_TOKEN desde el entorno y no se modificó. Retira esa variable manualmente para desconectarla." });
  }

  const local = await readLocalGoogleDriveSecrets();
  const refreshToken = local.GOOGLE_REFRESH_TOKEN;
  if (!refreshToken) return json(200, { disconnected: true });

  try {
    await revokeGoogleRefreshToken(refreshToken);
    if (local.GOOGLE_DRIVE_ROOT_FOLDER_ID) {
      await writeFile(credentialFile, `GOOGLE_DRIVE_ROOT_FOLDER_ID=${local.GOOGLE_DRIVE_ROOT_FOLDER_ID}\n`, { mode: 0o600 });
    } else {
      await unlink(credentialFile);
    }
    return json(200, { disconnected: true });
  } catch {
    return json(502, { error: "Google no confirmó la desconexión. No se borró el archivo local de credenciales." });
  }
}
