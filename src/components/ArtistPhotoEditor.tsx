"use client";

import { useEffect, useRef, useState, type PointerEvent } from "react";
import { RotateCcw, Scan } from "lucide-react";
import type { ArtistCrop } from "@/data/site-content";

const PREVIEW_SIZE = 360;
const OUTPUT_SIZE = 900;
const DEFAULT_CROP: ArtistCrop = { x: 0, y: 0, zoom: 1 };

export function ArtistPhotoEditor({ src, initialCrop, locale, onCancel, onApply }: {
  src: string;
  initialCrop: ArtistCrop;
  locale: "es" | "en";
  onCancel: () => void;
  onApply: (file: File, crop: ArtistCrop) => void;
}) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const previewCanvasRef = useRef<HTMLCanvasElement>(null);
  const imageRef = useRef<HTMLImageElement | null>(null);
  const dragRef = useRef<{ pointerId: number; x: number; y: number } | null>(null);
  const [crop, setCrop] = useState<ArtistCrop>(initialCrop);
  const [imageStatus, setImageStatus] = useState<{ src: string; status: "loading" | "ready" | "error" }>({ src, status: "loading" });
  const ready = imageStatus.src === src && imageStatus.status === "ready";
  const error = imageStatus.src === src && imageStatus.status === "error";
  const labels = locale === "es"
    ? { title: "Recorte de perfil · 1:1", helper: "Arrastra la imagen para ajustar el encuadre.", zoom: "Zoom", center: "Centrar imagen", reset: "Restablecer recorte", cancel: "Cancelar", save: "Usar fotografía", error: "No se pudo preparar el recorte." }
    : { title: "Profile crop · 1:1", helper: "Drag the image to adjust its position.", zoom: "Zoom", center: "Center image", reset: "Reset crop", cancel: "Cancel", save: "Use photo", error: "Could not prepare the crop." };

  useEffect(() => {
    const image = new window.Image();
    image.onload = () => { imageRef.current = image; setImageStatus({ src, status: "ready" }); };
    image.onerror = () => setImageStatus({ src, status: "error" });
    image.src = src;
    return () => { image.onload = null; image.onerror = null; };
  }, [src, labels.error]);

  useEffect(() => {
    if (!ready || !canvasRef.current || !imageRef.current) return;
    const canvas = canvasRef.current;
    const context = canvas.getContext("2d");
    const image = imageRef.current;
    if (!context) return;
    const scale = Math.max(PREVIEW_SIZE / image.naturalWidth, PREVIEW_SIZE / image.naturalHeight) * crop.zoom;
    const width = image.naturalWidth * scale;
    const height = image.naturalHeight * scale;
    const offsetX = clamp((PREVIEW_SIZE - width) / 2 + crop.x * PREVIEW_SIZE, PREVIEW_SIZE - width, 0);
    const offsetY = clamp((PREVIEW_SIZE - height) / 2 + crop.y * PREVIEW_SIZE, PREVIEW_SIZE - height, 0);
    canvas.width = PREVIEW_SIZE;
    canvas.height = PREVIEW_SIZE;
    context.clearRect(0, 0, PREVIEW_SIZE, PREVIEW_SIZE);
    context.drawImage(image, offsetX, offsetY, width, height);
    const preview = previewCanvasRef.current?.getContext("2d");
    preview?.clearRect(0, 0, PREVIEW_SIZE, PREVIEW_SIZE);
    if (preview && canvasRef.current) preview.drawImage(canvasRef.current, 0, 0);
  }, [crop, ready]);

  const onPointerDown = (event: PointerEvent<HTMLCanvasElement>) => {
    event.currentTarget.setPointerCapture(event.pointerId);
    dragRef.current = { pointerId: event.pointerId, x: event.clientX, y: event.clientY };
  };
  const onPointerMove = (event: PointerEvent<HTMLCanvasElement>) => {
    const last = dragRef.current;
    if (!last || last.pointerId !== event.pointerId) return;
    const bounds = event.currentTarget.getBoundingClientRect();
    setCrop((value) => ({ ...value, x: value.x + (event.clientX - last.x) / bounds.width, y: value.y + (event.clientY - last.y) / bounds.height }));
    dragRef.current = { ...last, x: event.clientX, y: event.clientY };
  };
  const stopDrag = () => { dragRef.current = null; };
  const exportCrop = () => {
    const canvas = canvasRef.current;
    const image = imageRef.current;
    if (!canvas || !image || !ready) return;
    const output = document.createElement("canvas");
    output.width = OUTPUT_SIZE;
    output.height = OUTPUT_SIZE;
    const context = output.getContext("2d");
    if (!context) return;
    const scale = Math.max(OUTPUT_SIZE / image.naturalWidth, OUTPUT_SIZE / image.naturalHeight) * crop.zoom;
    const width = image.naturalWidth * scale;
    const height = image.naturalHeight * scale;
    const offsetX = clamp((OUTPUT_SIZE - width) / 2 + crop.x * OUTPUT_SIZE, OUTPUT_SIZE - width, 0);
    const offsetY = clamp((OUTPUT_SIZE - height) / 2 + crop.y * OUTPUT_SIZE, OUTPUT_SIZE - height, 0);
    context.drawImage(image, offsetX, offsetY, width, height);
    output.toBlob((blob) => {
      if (!blob) return;
      onApply(new File([blob], "artist-profile.webp", { type: "image/webp", lastModified: Date.now() }), crop);
    }, "image/webp", .88);
  };

  return <div className="artist-crop-backdrop" role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget) onCancel(); }}>
    <section className="artist-crop-dialog" role="dialog" aria-modal="true" aria-labelledby="artist-crop-title">
      <div className="admin-card-heading"><div><h2 id="artist-crop-title">{labels.title}</h2><p>{labels.helper}</p></div></div>
      <div className="artist-crop-layout">
        <div className="artist-crop-preview"><canvas ref={canvasRef} aria-label={labels.title} onPointerDown={onPointerDown} onPointerMove={onPointerMove} onPointerUp={stopDrag} onPointerCancel={stopDrag} style={{ touchAction: "none", cursor: "grab" }}/></div>
        <div className="artist-crop-tools">
          <div className="artist-crop-result"><span>{locale === "es" ? "Vista previa" : "Preview"}</span><canvas width={PREVIEW_SIZE} height={PREVIEW_SIZE} ref={previewCanvasRef}/></div>
          <label className="admin-field"><span>{labels.zoom} · {crop.zoom.toFixed(2)}×</span><input aria-label={labels.zoom} type="range" min="1" max="3" step="0.01" value={crop.zoom} onChange={(event) => setCrop((value) => ({ ...value, zoom: Number(event.target.value) }))}/></label>
          <div className="artist-crop-actions"><button className="admin-button" type="button" onClick={() => setCrop(DEFAULT_CROP)}><Scan size={15}/>{labels.center}</button><button className="admin-button" type="button" onClick={() => setCrop(initialCrop)}><RotateCcw size={15}/>{labels.reset}</button></div>
          {!ready && !error && <p className="admin-help">{locale === "es" ? "Cargando imagen…" : "Loading image…"}</p>}{error && <p className="admin-status" role="alert">{labels.error}</p>}
        </div>
      </div>
      <footer className="artist-crop-footer"><button type="button" className="admin-button" onClick={onCancel}>{labels.cancel}</button><button type="button" className="admin-button admin-save" onClick={exportCrop} disabled={!ready}>{labels.save}</button></footer>
    </section>
  </div>;
}

function clamp(value: number, min: number, max: number) { return Math.min(Math.max(value, min), max); }
