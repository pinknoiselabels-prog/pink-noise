"use client";
import Image from "next/image";
import Link from "next/link";
import type { MouseEventHandler } from "react";
import { useEffect } from "react";
import { resolveMedia } from "@/data/site-content";
import { useSiteContent } from "./SiteContentProvider";
import { editorHref } from "./EditMode";

function publicSource(source: string) {
  if (source.startsWith("asset://")) return source;
  return source;
}

export function BrandLogo({ locale, footer = false, onClick }: { locale: "es" | "en"; footer?: boolean; onClick?: MouseEventHandler<HTMLAnchorElement> }) {
  const { content, editMode } = useSiteContent();
  const logo = publicSource(resolveMedia(content.brand.logo, content.assets));
  return <Link className={`brand-logo${footer ? " brand-logo-footer" : ""}${editMode ? " edit-mode-brand" : ""}`} href={editMode ? editorHref({ tab: "brand", locale }) : `/${locale}`} aria-label={editMode ? (locale === "es" ? "Editar el logotipo de PINK NOISE" : "Edit the PINK NOISE logo") : "PINK NOISE"} onClick={onClick}>
    {logo && <Image src={logo} alt="" width={1080} height={1080} unoptimized priority={!footer} />}
    {editMode && <span className="edit-mode-card-hint"><span>{locale === "es" ? "Editar identidad" : "Edit brand"}</span></span>}
  </Link>;
}

export function BrandIconSync() {
  const { content } = useSiteContent();
  const icon = publicSource(resolveMedia(content.brand.icon, content.assets));
  useEffect(() => {
    if (!icon) return;
    const links = Array.from(document.querySelectorAll<HTMLLinkElement>('link[rel~="icon"]'));
    for (const link of links) { link.href = icon; link.type = "image/png"; }
  }, [icon]);
  return null;
}
