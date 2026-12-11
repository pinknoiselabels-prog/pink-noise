import { createServer } from "node:http";
import { spawn } from "node:child_process";
import { createHash } from "node:crypto";
import { access, mkdir, writeFile } from "node:fs/promises";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const root = dirname(dirname(fileURLToPath(import.meta.url)));
const host = "127.0.0.1";
const port = 4317;
const origin = "http://127.0.0.1:3000";
const allowedOrigins = new Set([origin, "http://localhost:3000"]);
const maxRequestBytes = 32 * 1024 * 1024;
const contentFile = join(root, "src", "data", "site-content.json");
const mediaDirectory = join(root, "public", "admin-media");
const includedRoots = [".github", ".gitignore", "eslint.config.mjs", "next.config.ts", "package.json", "package-lock.json", "README.md", "public", "scripts", "src", "start-admin-local.cmd", "tsconfig.json"];
const imageExtensions = new Map([["image/png", "png"], ["image/jpeg", "jpg"], ["image/webp", "webp"], ["image/gif", "gif"], ["image/avif", "avif"]]);
let nextProcess;
let helperServer;

function reply(response, status, body, incomingOrigin) {
  const requestOrigin = allowedOrigins.has(incomingOrigin) ? incomingOrigin : origin;
  response.writeHead(status, { "content-type": "application/json; charset=utf-8", "cache-control": "no-store", "access-control-allow-origin": requestOrigin, "access-control-allow-methods": "GET, POST, OPTIONS", "access-control-allow-headers": "content-type", vary: "Origin" });
  response.end(JSON.stringify(body));
}

function readJson(request) {
  return new Promise((resolve, reject) => {
    let size = 0;
    const chunks = [];
    request.on("data", (chunk) => {
      size += chunk.length;
      if (size > maxRequestBytes) { reject(new Error("El contenido supera el límite local de 32 MB.")); request.destroy(); return; }
      chunks.push(chunk);
    });
    request.on("end", () => {
      try { resolve(JSON.parse(Buffer.concat(chunks).toString("utf8"))); }
      catch { reject(new Error("El cuerpo de la solicitud no es JSON válido.")); }
    });
    request.on("error", reject);
  });
}

function validContent(value) {
  return !!value && typeof value === "object" && value.schemaVersion === 2 && value.brand && typeof value.brand.logo === "string" && typeof value.brand.icon === "string" && value.translations?.es?.home && value.translations?.en?.home && Array.isArray(value.artists) && Array.isArray(value.news) && Array.isArray(value.projects) && Array.isArray(value.releases) && Array.isArray(value.management) && Array.isArray(value.assets) && value.contact?.es && value.contact?.en && value.featured?.es && value.featured?.en && value.auditions?.es && value.auditions?.en && (!value.auditionProgram || (Number.isFinite(value.auditionProgram.minimumAge) && Array.isArray(value.auditionProgram.voiceCalls) && Array.isArray(value.auditionProgram.staffCalls)));
}

async function materializeImages(content) {
  const assetsById = new Map();
  for (const asset of content.assets) {
    if (!asset || typeof asset.id !== "string" || typeof asset.dataUrl !== "string") throw new Error("El paquete contiene una imagen inválida.");
    const extension = imageExtensions.get(asset.mimeType);
    if (!extension) throw new Error(`Formato de imagen no admitido: ${asset.mimeType || "desconocido"}. Usa PNG, JPEG, WebP, GIF o AVIF.`);
    const match = asset.dataUrl.match(/^data:(image\/[a-z0-9.+-]+);base64,([A-Za-z0-9+/=]+)$/i);
    if (!match || match[1].toLowerCase() !== asset.mimeType.toLowerCase()) throw new Error(`La imagen «${asset.name || asset.id}» no coincide con su MIME.`);
    const bytes = Buffer.from(match[2], "base64");
    if (bytes.length > 10 * 1024 * 1024) throw new Error(`La imagen «${asset.name || asset.id}» supera el límite de 10 MB.`);
    const digest = createHash("sha256").update(bytes).digest("hex").slice(0, 24);
    const relativePath = `/admin-media/${digest}.${extension}`;
    await mkdir(mediaDirectory, { recursive: true });
    try { await writeFile(join(mediaDirectory, `${digest}.${extension}`), bytes, { flag: "wx" }); }
    catch (error) { if (error?.code !== "EEXIST") throw error; }
    assetsById.set(asset.id, relativePath);
  }
  const replace = (reference) => {
    if (typeof reference !== "string" || !reference.startsWith("asset://")) return reference;
    const result = assetsById.get(reference.slice("asset://".length));
    if (!result) throw new Error("El contenido hace referencia a una imagen ausente del paquete.");
    return result;
  };
  content.brand.logo = replace(content.brand.logo);
  content.brand.icon = replace(content.brand.icon);
  for (const item of content.artists) {
    item.image = replace(item.image);
    item.imageOriginal = replace(item.imageOriginal || item.image);
  }
  for (const item of content.news) item.image = replace(item.image);
  for (const item of content.projects) item.image = replace(item.image);
  for (const item of content.releases) item.cover = replace(item.cover);
  for (const item of content.management) item.photo = replace(item.photo);
  content.assets = [];
  return content;
}

function git(args, timeoutMs = 180000) {
  return new Promise((resolve, reject) => {
    const child = spawn("git", args, { cwd: root, windowsHide: true, stdio: ["ignore", "pipe", "pipe"] });
    let stdout = "";
    let stderr = "";
    const timeout = setTimeout(() => child.kill(), timeoutMs);
    child.stdout.setEncoding("utf8").on("data", (data) => { stdout += data; });
    child.stderr.setEncoding("utf8").on("data", (data) => { stderr += data; });
    child.on("error", (error) => { clearTimeout(timeout); reject(error); });
    child.on("close", (code) => {
      clearTimeout(timeout);
      resolve({ code: code ?? 1, stdout: stdout.trim(), stderr: stderr.trim() });
    });
  });
}

async function runGit(args) {
  const result = await git(args);
  if (result.code !== 0) throw new Error(result.stderr || result.stdout || `Git terminó con código ${result.code}.`);
  return result.stdout;
}

async function publish(content) {
  const remote = await runGit(["remote", "get-url", "origin"]);
  const allowedRemote = ["https://github.com/pinknoiselabels-prog/pink-noise.git", "git@github.com:pinknoiselabels-prog/pink-noise.git"];
  if (!allowedRemote.includes(remote)) throw new Error("El remoto origin no coincide con el repositorio oficial de PINK NOISE; no se hizo ningún push.");
  const branch = await runGit(["branch", "--show-current"]);
  if (branch !== "main") throw new Error(`La publicación solo está preparada para main (rama actual: ${branch || "sin rama"}).`);
  const preStaged = await runGit(["diff", "--cached", "--name-only"]);
  if (preStaged) throw new Error("Hay cambios ya preparados en Git. Confírmalos o retíralos antes de publicar desde el panel.");

  const committedContent = await materializeImages(content);
  await writeFile(contentFile, `${JSON.stringify(committedContent, null, 2)}\n`, "utf8");

  const head = await git(["rev-parse", "--verify", "HEAD"]);
  const initialCommit = head.code !== 0;
  if (initialCommit) {
    const remoteMain = await git(["ls-remote", "--heads", "origin", "main"]);
    if (remoteMain.code !== 0) throw new Error(remoteMain.stderr || "No se pudo comprobar origin/main; no se hizo ningún push.");
    if (remoteMain.stdout) throw new Error("El repositorio remoto ya tiene historial en main. No se sobrescribió; primero conecta e integra ese historial localmente.");
  }
  let stagedPaths = includedRoots;
  if (!initialCommit) {
    stagedPaths = ["src/data/site-content.json"];
    try { await access(mediaDirectory); stagedPaths.push("public/admin-media"); } catch { /* No uploaded media yet. */ }
  }
  await runGit(["add", "--", ...stagedPaths]);
  const staged = await git(["diff", "--cached", "--quiet"]);
  if (staged.code === 0) return { committed: false, pushed: false, message: "No hay cambios nuevos para enviar." };
  if (staged.code !== 1) throw new Error(staged.stderr || "No se pudieron revisar los archivos preparados.");
  await runGit(["commit", "-m", initialCommit ? "Add PINK NOISE static site" : "Update PINK NOISE site content"]);
  await runGit(["push", "origin", "main"]);
  return { committed: true, pushed: true, initialCommit, message: "Cambios enviados a origin/main. Git Credential Manager gestionó la autorización fuera del navegador." };
}

helperServer = createServer(async (request, response) => {
  if (request.headers.host !== `${host}:${port}`) return reply(response, 403, { error: "Host local no permitido." }, request.headers.origin);
  if (request.method === "OPTIONS") {
    if (!allowedOrigins.has(request.headers.origin)) return reply(response, 403, { error: "Origen del navegador no permitido." }, request.headers.origin);
    return reply(response, 204, {}, request.headers.origin);
  }
  if (request.url === "/health" && request.method === "GET") {
    if (!allowedOrigins.has(request.headers.origin)) return reply(response, 403, { error: "Abre el panel desde el lanzador local." }, request.headers.origin);
    const [branch, remote, credential] = await Promise.all([git(["branch", "--show-current"]), git(["remote", "get-url", "origin"]), git(["config", "--get", "credential.helper"])]);
    const allowedRemotes = ["https://github.com/pinknoiselabels-prog/pink-noise.git", "git@github.com:pinknoiselabels-prog/pink-noise.git"];
    const ready = branch.code === 0 && branch.stdout === "main" && remote.code === 0 && allowedRemotes.includes(remote.stdout);
    return reply(response, 200, { ready, branch: branch.stdout, remote: remote.stdout, credentialManager: credential.code === 0 && credential.stdout.toLowerCase().includes("manager") }, request.headers.origin);
  }
  if (request.url !== "/publish" || request.method !== "POST") return reply(response, 404, { error: "Ruta no encontrada." }, request.headers.origin);
  if (!allowedOrigins.has(request.headers.origin) || request.headers["content-type"] !== "application/json") return reply(response, 403, { error: "La publicación solo acepta una petición JSON desde el panel local." }, request.headers.origin);
  try {
    const body = await readJson(request);
    if (!validContent(body?.content)) return reply(response, 400, { error: "El contenido no cumple el esquema v2 de PINK NOISE." }, request.headers.origin);
    const result = await publish(body.content);
    return reply(response, 200, result, request.headers.origin);
  } catch (error) {
    const message = error instanceof Error ? error.message : "No se pudo publicar el contenido.";
    return reply(response, 500, { error: message }, request.headers.origin);
  }
});

helperServer.on("error", (error) => {
  console.error(`No se pudo iniciar el publicador local: ${error.message}`);
  process.exitCode = 1;
});

async function ensureNextDev() {
  try {
    const response = await fetch(`${origin}/admin/`, { signal: AbortSignal.timeout(1800) });
    const html = await response.text();
    if (response.ok && html.includes("PINK NOISE") && html.includes("Panel local")) {
    console.log(`Reutilizando Next.js local: ${origin}/admin/`);
      return;
    }
  } catch { /* Start the local Next.js app below. */ }
  const nextCli = join(root, "node_modules", "next", "dist", "bin", "next");
  await access(nextCli);
  nextProcess = spawn(process.execPath, [nextCli, "dev", "--hostname", host, "--port", "3000"], { cwd: root, env: { ...process.env, NEXT_BASE_PATH: "", NEXT_ASSET_PREFIX: "" }, stdio: "inherit", windowsHide: false });
  nextProcess.on("error", (error) => console.error(`No se pudo iniciar Next.js: ${error.message}`));
  console.log(`Iniciando Next.js local: ${origin}/admin/`);
}

async function shutdown() {
  await new Promise((resolve) => helperServer.close(resolve));
  if (nextProcess && !nextProcess.killed) nextProcess.kill();
  process.exit(0);
}

try {
  helperServer.listen(port, host, async () => {
    console.log(`Publicador local activo en http://${host}:${port}; no guarda credenciales.`);
    console.log(`Abre el panel local: ${origin}/admin/`);
    await ensureNextDev();
  });
  process.on("SIGINT", () => void shutdown());
  process.on("SIGTERM", () => void shutdown());
} catch (error) {
  console.error(error);
  process.exitCode = 1;
}
