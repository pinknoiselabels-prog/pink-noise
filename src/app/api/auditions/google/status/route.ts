import { getGoogleDriveConnectionStatus } from "@/lib/google-drive";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  const status = await getGoogleDriveConnectionStatus(request);
  return Response.json(status, { headers: { "Cache-Control": "no-store", "Referrer-Policy": "no-referrer" } });
}
