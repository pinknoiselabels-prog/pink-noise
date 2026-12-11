import { createHash, randomUUID } from "node:crypto";
import { defaultContent, normalizeAuditionProgram, type AuditionCall } from "@/data/site-content";
import { exchangeRefreshToken, readGoogleDriveConfig, type GoogleDriveConfig } from "@/lib/google-drive";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";
const accountEmail = "pinknoiselabels@gmail.com";
const driveFolderMime = "application/vnd.google-apps.folder";
const rateWindowMs = 10 * 60 * 1000;
const rateLimit = new Map<string, number[]>();
const recentRequests = new Map<string, number>();

function configured(config: GoogleDriveConfig | null) {
  const program = normalizeAuditionProgram(defaultContent.auditionProgram);
  return Boolean(config && program.privacyNotice.es.trim() && program.privacyNotice.en.trim());
}

function isOpen(call: AuditionCall, now = Date.now(), mode?: "voice" | "staff") {
  const start = Date.parse(call.opensAt);
  const end = Date.parse(call.closesAt) + 86_399_999;
  const completeTitles = Boolean(call.title.es.trim() && call.title.en.trim());
  const completeStaffSpecialties = call.specialties.every((specialty) => specialty.name.es.trim() && specialty.name.en.trim());
  const hasStaffSpecialty = mode !== "staff" || call.specialties.length > 0;
  return call.enabled && completeTitles && completeStaffSpecialties && hasStaffSpecialty && Number.isFinite(start) && Number.isFinite(end) && start <= now && now <= end;
}

function publicCalls(calls: AuditionCall[], now: number, mode: "voice" | "staff", ready: boolean) {
  return calls.map((call) => ({
    id: call.id,
    title: call.title,
    requirements: call.requirements,
    instructions: call.instructions,
    specialties: call.specialties,
    opensAt: call.opensAt,
    closesAt: call.closesAt,
    open: ready && isOpen(call, now, mode),
  }));
}

export async function GET(request: Request) {
  const program = normalizeAuditionProgram(defaultContent.auditionProgram);
  const now = Date.now();
  const ready = configured(await readGoogleDriveConfig(request));
  return Response.json({
    ready,
    minimumAge: program.minimumAge,
    privacyNotice: program.privacyNotice,
    voiceCalls: publicCalls(program.voiceCalls, now, "voice", ready),
    staffCalls: publicCalls(program.staffCalls, now, "staff", ready),
  }, { headers: { "Cache-Control": "no-store" } });
}

function clean(value: unknown, maxLength: number) {
  return typeof value === "string" ? value.trim().slice(0, maxLength) : "";
}

function validHttpsUrl(value: string, allowedHosts?: string[]) {
  try {
    const url = new URL(value);
    return url.protocol === "https:" && (!allowedHosts || allowedHosts.includes(url.hostname.toLowerCase()));
  } catch { return false; }
}

function availableCall(mode: "voice" | "staff", callId: string) {
  const program = normalizeAuditionProgram(defaultContent.auditionProgram);
  const call = (mode === "voice" ? program.voiceCalls : program.staffCalls).find((item) => item.id === callId);
  return call && isOpen(call, Date.now(), mode) ? { program, call } : null;
}

function json(status: number, body: Record<string, unknown>) {
  return Response.json(body, { status, headers: { "Cache-Control": "no-store" } });
}

async function driveRequest<T>(token: string, path: string, init?: RequestInit): Promise<T> {
  const response = await fetch(`https://www.googleapis.com/drive/v3/${path}`, { ...init, headers: { Authorization: `Bearer ${token}`, ...(init?.headers || {}) }, cache: "no-store" });
  const body = await response.json().catch(() => ({})) as T;
  if (!response.ok) throw new Error("Google Drive request failed.");
  return body;
}

async function getOrCreateFolder(token: string, name: string, parentId: string) {
  const escapedName = name.replace(/\\/g, "\\\\").replace(/'/g, "\\'");
  const query = `name='${escapedName}' and mimeType='${driveFolderMime}' and '${parentId}' in parents and trashed=false`;
  const found = await driveRequest<{ files?: Array<{ id: string }> }>(token, `files?q=${encodeURIComponent(query)}&pageSize=1&fields=files(id)`);
  if (found.files?.[0]?.id) return found.files[0].id;
  const created = await driveRequest<{ id?: string }>(token, "files?fields=id", {
    method: "POST", headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ name, mimeType: driveFolderMime, parents: [parentId] }),
  });
  if (!created.id) throw new Error("Google Drive folder creation failed.");
  return created.id;
}

async function saveApplication(token: string, mode: "voice" | "staff", call: AuditionCall, application: Record<string, unknown>, request: Request) {
  const rootId = (await readGoogleDriveConfig(request))?.rootFolderId;
  if (!rootId) throw new Error("Google Drive root is not configured.");
  const modalityFolder = await getOrCreateFolder(token, mode === "voice" ? "VOICE AUDITIONS" : "STAFF AUDITIONS", rootId);
  const callFolder = await getOrCreateFolder(token, call.title.es.trim() || call.id, modalityFolder);
  const requestId = `${new Date().toISOString().slice(0, 10)}-${randomUUID()}`;
  const requestFolder = await getOrCreateFolder(token, requestId, callFolder);
  const metadata = { name: "application.json", mimeType: "application/json", parents: [requestFolder] };
  const body = new FormData();
  body.append("metadata", new Blob([JSON.stringify(metadata)], { type: "application/json" }));
  body.append("file", new Blob([JSON.stringify({ requestId, mode, callId: call.id, callTitle: call.title, receivedAt: new Date().toISOString(), ownerAccount: accountEmail, ...application }, null, 2)], { type: "application/json" }), "application.json");
  const response = await fetch("https://www.googleapis.com/upload/drive/v3/files?uploadType=multipart&fields=id", { method: "POST", headers: { Authorization: `Bearer ${token}` }, body, cache: "no-store" });
  if (!response.ok) throw new Error("Google Drive file creation failed.");
}

type CommonApplication = { callId: string; locale: "es" | "en"; name: string; stageName: string; age: number; country: string; instagram: string; introduction: string; privacyAccepted: boolean; startedAt: number; website: string };

function validateCommon(value: Record<string, unknown>, minimumAge: number): CommonApplication | string {
  const name = clean(value.name, 160);
  const stageName = clean(value.stageName, 100);
  const country = clean(value.country, 100);
  const instagram = clean(value.instagram, 50).replace(/^@/, "");
  const introduction = clean(value.introduction, 4000);
  const age = Number(value.age);
  const locale = value.locale === "en" ? "en" : value.locale === "es" ? "es" : null;
  if (!locale || name.length < 2 || stageName.length < 1 || !Number.isInteger(age) || age < minimumAge || age > 100 || !country || !/^[A-Za-z0-9._]{1,30}$/.test(instagram) || introduction.length < 10 || value.privacyAccepted !== true) return "invalid-fields";
  return { callId: clean(value.callId, 100), locale, name, stageName, age, country, instagram: `@${instagram}`, introduction, privacyAccepted: true, startedAt: Number(value.startedAt), website: clean(value.website, 200) };
}

export async function POST(request: Request) {
  const googleConfig = await readGoogleDriveConfig(request);
  if (!configured(googleConfig)) return json(503, { error: "unavailable" });
  const requestUrl = new URL(request.url);
  const origin = request.headers.get("origin");
  if (origin && origin !== requestUrl.origin) return json(403, { error: "forbidden" });
  const contentLength = Number(request.headers.get("content-length") || 0);
  if (contentLength > 32_000) return json(413, { error: "too-large" });
  const ip = request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || "unknown";
  const times = (rateLimit.get(ip) || []).filter((time) => Date.now() - time < rateWindowMs);
  if (times.length >= 5) return json(429, { error: "rate-limit" });
  times.push(Date.now());
  rateLimit.set(ip, times);
  try {
    const rawBody = await request.text();
    if (rawBody.length > 32_000) return json(413, { error: "too-large" });
    let value: Record<string, unknown>;
    try { value = JSON.parse(rawBody) as Record<string, unknown>; }
    catch { return json(400, { error: "invalid-request" }); }
    if (!value || typeof value !== "object" || Array.isArray(value)) return json(400, { error: "invalid-request" });
    if (clean(value.website, 200)) return json(200, { received: true });
    const startedAt = Number(value.startedAt);
    if (!Number.isFinite(startedAt) || Date.now() - startedAt < 2500 || Date.now() - startedAt > 24 * 60 * 60 * 1000) return json(400, { error: "invalid-submission" });
    const mode = value.mode === "voice" || value.mode === "staff" ? value.mode : null;
    const callId = clean(value.callId, 100);
    const matched = mode && availableCall(mode, callId);
    if (!mode || !matched) return json(410, { error: "call-closed" });
    const common = validateCommon(value, matched.program.minimumAge);
    if (typeof common === "string") return json(400, { error: common });
    const application: Record<string, unknown> = { ...common, acceptedPrivacyNotice: matched.program.privacyNotice[common.locale], startedAt: undefined, website: undefined };
    if (mode === "voice") {
      const bandlab = clean(value.bandlab, 2048);
      const video = clean(value.video, 2048);
      const bandlabOk = bandlab && validHttpsUrl(bandlab, ["bandlab.com", "www.bandlab.com"]);
      const videoOk = video && validHttpsUrl(video, ["youtube.com", "www.youtube.com", "m.youtube.com", "youtu.be", "drive.google.com", "docs.google.com"]);
      if ((!bandlab && !video) || (bandlab && !bandlabOk) || (video && !videoOk)) return json(400, { error: "invalid-demonstration" });
      application.demonstrations = { bandlab: bandlab || "", video: video || "" };
      application.experience = clean(value.experience, 4000);
      application.comments = clean(value.comments, 4000);
      const links = Array.isArray(value.otherLinks) ? value.otherLinks.slice(0, 8).map((link) => clean(link, 2048)).filter(Boolean) : [];
      if (links.some((link) => !validHttpsUrl(link))) return json(400, { error: "invalid-url" });
      application.otherLinks = links;
    } else {
      const specialties = Array.isArray(value.specialties) ? [...new Set(value.specialties.filter((item): item is string => typeof item === "string"))] : [];
      if (!specialties.length || specialties.length > 12 || specialties.some((id) => !matched.call.specialties.some((item) => item.id === id))) return json(400, { error: "invalid-specialty" });
      const portfolio = clean(value.portfolio, 2048);
      const previousWork = Array.isArray(value.previousWork) ? value.previousWork.slice(0, 12).map((link) => clean(link, 2048)).filter(Boolean) : [];
      if ((portfolio && !validHttpsUrl(portfolio)) || previousWork.some((link) => !validHttpsUrl(link))) return json(400, { error: "invalid-url" });
      application.specialties = specialties.map((id) => matched.call.specialties.find((item) => item.id === id)?.name || id);
      application.portfolio = portfolio;
      application.previousWork = previousWork;
      application.experience = clean(value.experience, 4000);
      application.tools = clean(value.tools, 1000);
      application.availability = clean(value.availability, 1000);
      application.comments = clean(value.comments, 4000);
    }
    const fingerprint = createHash("sha256").update(`${ip}:${JSON.stringify(application)}`).digest("hex");
    const duplicateAt = recentRequests.get(fingerprint);
    if (duplicateAt && Date.now() - duplicateAt < rateWindowMs) return json(409, { error: "duplicate" });
    const token = await exchangeRefreshToken(googleConfig!);
    await saveApplication(token, mode, matched.call, application, request);
    const now = Date.now();
    recentRequests.set(fingerprint, now);
    for (const [key, timestamp] of recentRequests) if (now - timestamp > rateWindowMs) recentRequests.delete(key);
    return json(201, { received: true });
  } catch {
    return json(503, { error: "storage-unavailable" });
  }
}
