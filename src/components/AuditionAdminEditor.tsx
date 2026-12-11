"use client";
import { useEffect, useState } from "react";
import { Plus, Trash2 } from "lucide-react";
import type { AuditionCall, AuditionProgram, AuditionSpecialty, LocalizedText, SiteContent } from "@/data/site-content";
import type { Locale } from "@/i18n/config";

const freshId = () => crypto.randomUUID();
const specialtySeeds: AuditionSpecialty[] = [
  { id: "photo-editor", name: { es: "Editor/a de fotografías", en: "Photo editor" } },
  { id: "video-editor", name: { es: "Editor/a de videos", en: "Video editor" } },
  { id: "audio-mixer", name: { es: "Mixeador/a de audio", en: "Audio mixer" } },
  { id: "lyricist", name: { es: "Letrista", en: "Lyricist" } },
  { id: "vocal-guide", name: { es: "Creador/a de guías vocales", en: "Vocal guide creator" } },
];
const emptyLocalized = (): LocalizedText => ({ es: "", en: "" });
const emptyCall = (mode: "voice" | "staff"): AuditionCall => ({ id: freshId(), title: emptyLocalized(), enabled: false, opensAt: "", closesAt: "", requirements: emptyLocalized(), instructions: emptyLocalized(), specialties: mode === "staff" ? specialtySeeds.map((item) => ({ ...item, name: { ...item.name } })) : [] });
type DriveStatus = { status: "connected" | "disconnected" | "error" | "setup-required"; missing: string[]; canConnect: boolean; canDisconnect: boolean; persistence: "local-file" | "server-environment"; message: string };
const driveCopy = {
  es: {
    title: "Google Drive privado", connect: "Conectar Google Drive", disconnect: "Desconectar", connected: "Conectado con pinknoiselabels@gmail.com", disconnected: "Desconectado", checking: "Comprobando conexión…", error: "No se pudo comprobar el estado de Google Drive.", missing: "Faltan estas variables del servidor:", clickToConnect: "Al continuar, Google solicitará acceso drive.file para la cuenta propietaria.", localPersistence: "La conexión se guarda en un archivo local privado y permanece después de reiniciar el servidor local.", hostedPersistence: "La conexión alojada usa variables protegidas de Cloudflare Workers. Para desconectarla o renovarla, hay que actualizar esas variables en la configuración del proyecto.", hostedStorage: "Cloudflare Workers no puede guardar un token nuevo en el sistema de archivos de una función. La conexión alojada requiere configurar las variables protegidas GOOGLE_REFRESH_TOKEN y GOOGLE_DRIVE_ROOT_FOLDER_ID.", disconnectConfirm: "¿Desconectar Google Drive? Se revocará el acceso y se conservará el identificador de la carpeta privada.", disconnectedNotice: "Google Drive se desconectó. Puedes volver a conectarlo cuando quieras.", cancel: "La autorización se canceló. No se guardaron credenciales.", wrongAccount: "La cuenta seleccionada no es pinknoiselabels@gmail.com. Inicia sesión con la cuenta propietaria.", configError: "La configuración OAuth del servidor está incompleta o no es válida.", sessionError: "La sesión OAuth venció o no coincide. Inicia la conexión otra vez.", callbackMismatch: "El host o la ruta callback no coinciden con la configuración.", authorizationError: "Google no completó la autorización. Revisa el cliente y la URI callback.", scopeError: "Google no concedió el permiso drive.file.", refreshMissing: "Google no devolvió un token persistente. Prueba de nuevo y acepta el acceso sin conexión.", alreadyConnected: "La conexión ya existe. Desconéctala antes de volver a autorizar.", disconnectFailed: "No se pudo desconectar Google Drive.", status: "Estado de conexión", unavailable: "No se pudo validar la conexión. Comprueba el acceso y las variables protegidas del servidor.",
  },
  en: {
    title: "Private Google Drive", connect: "Connect Google Drive", disconnect: "Disconnect", connected: "Connected with pinknoiselabels@gmail.com", disconnected: "Disconnected", checking: "Checking connection…", error: "Could not check Google Drive status.", missing: "These server variables are missing:", clickToConnect: "Google will request drive.file access for the owner account.", localPersistence: "The connection is kept in a private local file and survives local server restarts.", hostedPersistence: "The hosted connection uses protected Cloudflare Workers variables. Disconnecting or renewing it requires updating those variables in project settings.", hostedStorage: "Cloudflare Workers functions cannot save a new token to their filesystem. A hosted connection requires the protected GOOGLE_REFRESH_TOKEN and GOOGLE_DRIVE_ROOT_FOLDER_ID variables.", disconnectConfirm: "Disconnect Google Drive? Access will be revoked and the private folder ID will be kept.", disconnectedNotice: "Google Drive is disconnected. You can connect it again at any time.", cancel: "Authorization was cancelled. No credentials were saved.", wrongAccount: "The selected account is not pinknoiselabels@gmail.com. Sign in with the owner account.", configError: "The server OAuth configuration is incomplete or invalid.", sessionError: "The OAuth session expired or did not match. Start the connection again.", callbackMismatch: "The host or callback route does not match the configured callback.", authorizationError: "Google could not complete authorization. Check the OAuth client and callback URI.", scopeError: "Google did not grant the drive.file permission.", refreshMissing: "Google did not return a persistent token. Try again and grant offline access.", alreadyConnected: "A connection already exists. Disconnect it before authorizing again.", disconnectFailed: "Google Drive could not be disconnected.", status: "Connection status", unavailable: "The connection could not be validated. Check server access and protected environment variables.",
  },
} as const;

export function AuditionAdminEditor({ locale, content, setContent, onStatus }: { locale: Locale; content: SiteContent; setContent: (value: SiteContent | ((current: SiteContent) => SiteContent)) => void; onStatus: (message: string) => void }) {
  const [driveStatus, setDriveStatus] = useState<DriveStatus | null>(null);
  const [driveBusy, setDriveBusy] = useState(false);
  const [driveMessage, setDriveMessage] = useState("");
  const english = locale === "en";
  const driveText = driveCopy[locale];
  const labels = english ? { title: "Application program", copy: "Voice and staff calls are independent. To open a call, provide a title in both languages, dates, and (for staff) at least one fully translated specialty. Changes stay in the local draft until published.", notice: "Privacy notice (required in both languages)", noticeHint: "Describe the data controller and contact, purpose, retention, Google Drive recipient, rights, and how to withdraw consent. Intake remains closed until both language versions and server storage are configured.", age: "Minimum age (15 or older)", calls: "Calls", add: "Add call", enabled: "Enable call", opens: "Opens", closes: "Closes", titleField: "Call title", requirements: "Requirements", instructions: "Applicant instructions", specialties: "Available staff specialties", addSpecialty: "Add specialty", remove: "Remove", drive: "Private Drive intake", checking: "Checking server configuration…", ready: "Server variables and privacy notice are present; a live Drive connection is checked on submission.", notReady: "Not configured. Form delivery is disabled until the owner sets server environment variables and publishes a complete privacy notice.", deleteConfirm: "Remove this call from the draft?" } : { title: "Programa de postulaciones", copy: "Para abrir una convocatoria, completa el título en ambos idiomas, las fechas y, para staff, al menos una especialidad traducida. Los cambios permanecen en el borrador local hasta publicarlos.", notice: "Aviso de privacidad (obligatorio en ambos idiomas)", noticeHint: "Describe el responsable y su contacto, finalidad, conservación, destinatario en Google Drive, derechos y cómo retirar el consentimiento. La recepción permanecerá cerrada hasta completar ambos idiomas y configurar el almacenamiento del servidor.", age: "Edad mínima (15 o más)", calls: "Convocatorias", add: "Añadir convocatoria", enabled: "Activar convocatoria", opens: "Apertura", closes: "Cierre", titleField: "Título de convocatoria", requirements: "Requisitos", instructions: "Instrucciones para aspirantes", specialties: "Especialidades de staff disponibles", addSpecialty: "Añadir especialidad", remove: "Eliminar", drive: "Recepción privada en Drive", checking: "Comprobando configuración del servidor…", ready: "Las variables del servidor y el aviso están presentes; la conexión real se verifica al enviar.", notReady: "Sin configurar. La recepción está desactivada hasta que el propietario configure las variables del servidor y publique un aviso de privacidad completo.", deleteConfirm: "¿Eliminar esta convocatoria del borrador?" };

  useEffect(() => {
    let active = true;
    const refresh = () => fetch("/api/auditions/google/status/", { cache: "no-store" })
      .then((response) => response.json())
      .then((result: DriveStatus) => { if (active) setDriveStatus(result); })
      .catch(() => { if (active) setDriveStatus(null); });
    const outcome = new URLSearchParams(window.location.search).get("googleDrive");
    let messageFrame = 0;
    if (outcome) {
      const messages: Record<string, string> = {
        connected: driveText.connected,
        cancelled: driveText.cancel,
        "wrong-account": driveText.wrongAccount,
        "configuration-error": driveText.configError,
        "callback-mismatch": driveText.callbackMismatch,
        "session-error": driveText.sessionError,
        "authorization-error": driveText.authorizationError,
        "scope-error": driveText.scopeError,
        "refresh-token-missing": driveText.refreshMissing,
        "already-connected": driveText.alreadyConnected,
        "hosted-storage-required": driveText.hostedStorage,
      };
      messageFrame = window.requestAnimationFrame(() => setDriveMessage(messages[outcome] || driveText.authorizationError));
      const url = new URL(window.location.href);
      url.searchParams.delete("googleDrive");
      window.history.replaceState({}, "", `${url.pathname}${url.search}${url.hash}`);
    }
    void refresh();
    return () => { active = false; window.cancelAnimationFrame(messageFrame); };
  }, [driveText]);

  const connectDrive = async () => {
    if (driveBusy) return;
    setDriveBusy(true);
    setDriveMessage("");
    try {
      const response = await fetch("/api/auditions/google/status/", { cache: "no-store" });
      if (!response.ok) throw new Error(driveText.error);
      const result = await response.json() as DriveStatus;
      setDriveStatus(result);
      if (result.missing.length) {
        setDriveMessage(`${driveText.missing} ${result.missing.join(", ")}.`);
        return;
      }
      if (result.status === "connected") {
        setDriveMessage(driveText.connected);
        return;
      }
      if (!result.canConnect) {
        setDriveMessage(result.persistence === "server-environment" ? driveText.hostedStorage : driveText.error);
        return;
      }
      window.location.assign(new URL("/api/auditions/google/authorize/", window.location.origin).href);
    } catch (error) {
      setDriveMessage(error instanceof Error ? error.message : driveText.error);
    } finally { setDriveBusy(false); }
  };

  const disconnectDrive = async () => {
    if (!driveStatus?.canDisconnect || driveBusy || !window.confirm(driveText.disconnectConfirm)) return;
    setDriveBusy(true);
    setDriveMessage("");
    try {
      const response = await fetch("/api/auditions/google/disconnect/", { method: "POST", cache: "no-store" });
      if (!response.ok) throw new Error(driveText.disconnectFailed);
      setDriveMessage(driveText.disconnectedNotice);
      const refreshed = await fetch("/api/auditions/google/status/", { cache: "no-store" }).then((item) => item.json()) as DriveStatus;
      setDriveStatus(refreshed);
    } catch (error) {
      setDriveMessage(error instanceof Error ? error.message : driveText.disconnectFailed);
    } finally { setDriveBusy(false); }
  };

  const updateProgram = (change: (program: AuditionProgram) => AuditionProgram) => setContent((current) => ({ ...current, auditionProgram: change(current.auditionProgram) }));
  const patchCall = (mode: "voice" | "staff", id: string, patch: Partial<AuditionCall>) => updateProgram((program) => ({ ...program, [mode === "voice" ? "voiceCalls" : "staffCalls"]: (mode === "voice" ? program.voiceCalls : program.staffCalls).map((call) => call.id === id ? { ...call, ...patch } : call) }));
  const addCall = (mode: "voice" | "staff") => updateProgram((program) => ({ ...program, [mode === "voice" ? "voiceCalls" : "staffCalls"]: [...(mode === "voice" ? program.voiceCalls : program.staffCalls), emptyCall(mode)] }));
  const removeCall = (mode: "voice" | "staff", id: string) => {
    if (!window.confirm(labels.deleteConfirm)) return;
    updateProgram((program) => ({ ...program, [mode === "voice" ? "voiceCalls" : "staffCalls"]: (mode === "voice" ? program.voiceCalls : program.staffCalls).filter((call) => call.id !== id) }));
    onStatus(english ? "Call removed from the draft." : "Convocatoria eliminada del borrador.");
  };
  const field = (label: string, value: string, onChange: (value: string) => void, multiline = false) => <label className="audition-field"><span>{label}</span>{multiline ? <textarea value={value} onChange={(event) => onChange(event.target.value)} rows={3}/> : <input value={value} onChange={(event) => onChange(event.target.value)}/>}</label>;
  const renderCalls = (mode: "voice" | "staff") => {
    const key = mode === "voice" ? "voiceCalls" : "staffCalls";
    const calls = content.auditionProgram[key];
    return <section className="admin-card audition-admin-mode">
      <div className="admin-card-heading"><div><h2>{mode === "voice" ? (english ? "Voice auditions" : "Audiciones de voz") : (english ? "Staff auditions" : "Audiciones de staff")}</h2><p>{mode === "voice" ? (english ? "For Spanish-language vocal interpretations." : "Para interpretación vocal de covers y parodias en español.") : (english ? "For production collaborators." : "Para colaboradores de producción.")}</p></div><button className="admin-button" onClick={() => addCall(mode)}><Plus size={15}/>{labels.add}</button></div>
      {!calls.length && <p className="admin-empty">{english ? "No calls configured. Add one as a draft." : "No hay convocatorias. Añade una como borrador."}</p>}
      {calls.map((call) => <article className="admin-record" key={call.id}>
        <div className="admin-record-heading"><span>{call.title[locale] || (english ? "Untitled call" : "Convocatoria sin título")}</span><button className="admin-icon-button" aria-label={labels.remove} onClick={() => removeCall(mode, call.id)}><Trash2 size={16}/></button></div>
        {field(labels.titleField, call.title[locale], (value) => patchCall(mode, call.id, { title: { ...call.title, [locale]: value } }))}
        <div className="audition-admin-dates"><label className="audition-field"><span>{labels.opens}</span><input aria-label={labels.opens} type="date" value={call.opensAt} onChange={(event) => patchCall(mode, call.id, { opensAt: event.target.value })}/></label><label className="audition-field"><span>{labels.closes}</span><input aria-label={labels.closes} type="date" value={call.closesAt} onChange={(event) => patchCall(mode, call.id, { closesAt: event.target.value })}/></label></div>
        {field(labels.requirements, call.requirements[locale], (value) => patchCall(mode, call.id, { requirements: { ...call.requirements, [locale]: value } }), true)}
        {field(labels.instructions, call.instructions[locale], (value) => patchCall(mode, call.id, { instructions: { ...call.instructions, [locale]: value } }), true)}
        {mode === "staff" && <fieldset className="admin-feature-group"><legend>{labels.specialties}</legend>{call.specialties.map((specialty) => <div className="audition-specialty-admin" key={specialty.id}>{field(english ? "Name" : "Nombre", specialty.name[locale], (name) => patchCall(mode, call.id, { specialties: call.specialties.map((item) => item.id === specialty.id ? { ...item, name: { ...item.name, [locale]: name } } : item) }))}<button className="admin-icon-button" aria-label={labels.remove} onClick={() => patchCall(mode, call.id, { specialties: call.specialties.filter((item) => item.id !== specialty.id) })}><Trash2 size={15}/></button></div>)}<button className="admin-button" onClick={() => patchCall(mode, call.id, { specialties: [...call.specialties, { id: freshId(), name: emptyLocalized() }] })}><Plus size={14}/>{labels.addSpecialty}</button></fieldset>}
        <label className="admin-feature-toggle"><input type="checkbox" checked={call.enabled} onChange={(event) => patchCall(mode, call.id, { enabled: event.target.checked })}/>{labels.enabled}</label>
      </article>)}
    </section>;
  };

  return <div className="audition-admin-editor">
    <section className="admin-card"><h2>{labels.title}</h2><p>{labels.copy}</p><label className="audition-field"><span>{labels.age}</span><input type="number" min={15} max={100} value={content.auditionProgram.minimumAge} onChange={(event) => updateProgram((program) => ({ ...program, minimumAge: Math.max(15, Math.min(100, Number(event.target.value) || 15)) }))}/></label>
      <div className="audition-drive-status audition-drive-connection"><strong>{driveText.title}</strong><p className="audition-drive-state" role="status">{!driveStatus ? driveText.checking : driveStatus.status === "connected" ? driveText.connected : driveStatus.status === "error" ? driveText.unavailable : driveText.disconnected}</p>
        {driveStatus?.missing.length ? <p>{driveText.missing} <code>{driveStatus.missing.join(", ")}</code></p> : null}
        {driveMessage && <p className="audition-drive-message" role="status">{driveMessage}</p>}
        {driveStatus?.status === "setup-required" && driveStatus.persistence === "server-environment" && <p>{driveText.hostedStorage}</p>}
        {driveStatus?.status === "disconnected" && driveStatus.persistence === "server-environment" && <p>{driveText.hostedStorage}</p>}
        <p>{driveStatus?.persistence === "server-environment" ? driveText.hostedPersistence : driveText.localPersistence}</p>
        <p>{driveText.clickToConnect}</p>
        <div className="audition-drive-actions">
          {driveStatus?.status !== "connected" && <button className="admin-button admin-save" type="button" onClick={() => void connectDrive()} disabled={driveBusy}>{driveBusy ? (english ? "Connecting…" : "Conectando…") : driveText.connect}</button>}
          {driveStatus?.status === "connected" && driveStatus.canDisconnect && <button className="admin-button" type="button" onClick={() => void disconnectDrive()} disabled={driveBusy}>{driveBusy ? (english ? "Disconnecting…" : "Desconectando…") : driveText.disconnect}</button>}
        </div>
      </div>
      <h3>{labels.notice}</h3><p className="admin-help">{labels.noticeHint}</p>{field("Español", content.auditionProgram.privacyNotice.es, (es) => updateProgram((program) => ({ ...program, privacyNotice: { ...program.privacyNotice, es } })), true)}{field("English", content.auditionProgram.privacyNotice.en, (en) => updateProgram((program) => ({ ...program, privacyNotice: { ...program.privacyNotice, en } })), true)}
    </section>
    {renderCalls("voice")}{renderCalls("staff")}
  </div>;
}
