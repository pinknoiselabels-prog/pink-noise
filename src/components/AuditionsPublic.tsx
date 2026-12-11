"use client";

import { createElement, useState, type KeyboardEvent } from "react";
import Script from "next/script";
import { ArrowUpRight, Mic2, Wrench } from "lucide-react";
import type { Locale } from "@/i18n/config";

type AuditionType = "voice" | "staff";

const FORMESTER_FORMS = {
  voice: { id: "CMqgbw9OK", url: "https://jgbuqomo.formester.com/f/CMqgbw9OK" },
  staff: { id: "MxaTcTvre", url: "https://jgbuqomo.formester.com/f/MxaTcTvre" },
} as const;

export default function AuditionsPublic({ locale }: { locale: Locale }) {
  const es = locale === "es";
  const [selected, setSelected] = useState<AuditionType>("voice");
  const [widgetError, setWidgetError] = useState(false);
  const copy = es
    ? {
        title: "Audiciones",
        voice: "Audiciones de voz",
        voiceShort: "VOICE AUDITIONS",
        voiceCopy: "Participa en la interpretación vocal de covers y parodias de K-pop en español.",
        staff: "Audiciones de staff",
        staffShort: "STAFF APPLICATIONS",
        staffCopy: "Colabora en las áreas creativas y de producción de PINK NOISE.",
        select: "Seleccionar",
        widgetError: "No se pudo cargar el formulario integrado. Puedes abrirlo directamente en Formester:",
        openForm: "Abrir formulario",
      }
    : {
        title: "Auditions",
        voice: "Voice auditions",
        voiceShort: "VOICE AUDITIONS",
        voiceCopy: "Take part in the vocal performance of Spanish-language K-pop covers and parodies.",
        staff: "Staff auditions",
        staffShort: "STAFF APPLICATIONS",
        staffCopy: "Collaborate in PINK NOISE’s creative and production areas.",
        select: "Select",
        widgetError: "The embedded form could not be loaded. You can open it directly in Formester:",
        openForm: "Open form",
      };

  const form = FORMESTER_FORMS[selected];
  const handleTabKeyDown = (event: KeyboardEvent<HTMLButtonElement>) => {
    if (!["ArrowLeft", "ArrowRight", "Home", "End"].includes(event.key)) return;
    event.preventDefault();
    const next: AuditionType = event.key === "Home" ? "voice" : event.key === "End" ? "staff" : selected === "voice" ? "staff" : "voice";
    setSelected(next);
    setWidgetError(false);
    document.getElementById(`audition-tab-${next}`)?.focus();
  };

  return (
    <section className="auditions-public" aria-label={copy.title}>
      <Script
        id="formester-standard-widget"
        src="https://assets.formester.com/widget/standard.js"
        type="module"
        strategy="afterInteractive"
        onError={() => setWidgetError(true)}
      />
      <div className="auditions-choice-grid" role="tablist" aria-label={copy.title}>
        <button
          id="audition-tab-voice"
          className={`audition-choice-card audition-choice-tab${selected === "voice" ? " is-selected" : ""}`}
          type="button"
          role="tab"
          aria-selected={selected === "voice"}
          aria-controls="audition-form-panel"
          tabIndex={selected === "voice" ? 0 : -1}
          onKeyDown={handleTabKeyDown}
          onClick={() => { setSelected("voice"); setWidgetError(false); }}
        >
          <span className="audition-choice-icon"><Mic2 size={22} aria-hidden="true" /></span>
          <span className="eyebrow">01 / {copy.voiceShort}</span>
          <span className="audition-choice-title">{copy.voice}</span>
          <span className="audition-choice-copy">{copy.voiceCopy}</span>
          <span className="primary-button audition-choice-action">{copy.select}<ArrowUpRight size={15} aria-hidden="true" /></span>
        </button>

        <button
          id="audition-tab-staff"
          className={`audition-choice-card audition-choice-tab${selected === "staff" ? " is-selected" : ""}`}
          type="button"
          role="tab"
          aria-selected={selected === "staff"}
          aria-controls="audition-form-panel"
          tabIndex={selected === "staff" ? 0 : -1}
          onKeyDown={handleTabKeyDown}
          onClick={() => { setSelected("staff"); setWidgetError(false); }}
        >
          <span className="audition-choice-icon"><Wrench size={22} aria-hidden="true" /></span>
          <span className="eyebrow">02 / {copy.staffShort}</span>
          <span className="audition-choice-title">{copy.staff}</span>
          <span className="audition-choice-copy">{copy.staffCopy}</span>
          <span className="primary-button audition-choice-action">{copy.select}<ArrowUpRight size={15} aria-hidden="true" /></span>
        </button>
      </div>

      <section
        id="audition-form-panel"
        className="audition-application-wrap formester-application"
        role="tabpanel"
        aria-labelledby={selected === "voice" ? "audition-tab-voice" : "audition-tab-staff"}
        key={form.id}
      >
        <div className="formester-panel-heading">
          <p className="eyebrow">{selected === "voice" ? "01 / VOICE" : "02 / STAFF"}</p>
          <h3>{selected === "voice" ? copy.voice : copy.staff}</h3>
        </div>
        {widgetError ? (
          <p className="audition-feedback is-warning" role="alert">
            {copy.widgetError} <a href={form.url} target="_blank" rel="noopener noreferrer">{copy.openForm}<ArrowUpRight size={14} aria-hidden="true" /></a>
          </p>
        ) : (
          <div className="formester-embed" aria-label={selected === "voice" ? copy.voice : copy.staff}>
            {/** Render one external custom element at a time; the official script is shared and loaded once by Next.js. */}
            {FormesterElement(form.id, form.url)}
          </div>
        )}
      </section>
    </section>
  );
}

function FormesterElement(id: string, url: string) {
  // React 19 supports custom elements; createElement keeps TypeScript's JSX
  // intrinsic-element list from requiring a global custom-element shim.
  return createElement("formester-standard-form", {
    "set-auto-height": "true",
    height: "100%",
    width: "100%",
    id,
    url,
  });
}
