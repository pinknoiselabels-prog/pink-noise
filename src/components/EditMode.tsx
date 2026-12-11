"use client";

import Link from "next/link";
import { Pencil } from "lucide-react";
import type { Locale } from "@/i18n/config";
import { useSiteContent } from "./SiteContentProvider";

export type AdminEditTab = "texts" | "brand" | "artists" | "releases" | "management" | "news" | "projects" | "auditions" | "contact" | "featured";

export function editorHref({ tab, locale, group, recordId }: { tab: AdminEditTab; locale: Locale; group?: string; recordId?: string }) {
  const query = new URLSearchParams({ tab, locale });
  if (group) query.set("group", group);
  if (recordId) query.set("record", recordId);
  return `/admin/?${query.toString()}`;
}

export function EditControl({ locale, tab, label, group, recordId }: { locale: Locale; tab: AdminEditTab; label?: string; group?: string; recordId?: string }) {
  const { editMode } = useSiteContent();
  if (!editMode) return null;
  const actionLabel = label || (locale === "es" ? "Editar este contenido" : "Edit this content");
  return <Link className="inline-edit-control" href={editorHref({ tab, locale, group, recordId })}>
    <Pencil size={14} aria-hidden="true"/><span>{locale === "es" ? "Editar" : "Edit"}</span><span className="visually-hidden">: {actionLabel}</span>
  </Link>;
}
