"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { Menu, X } from "lucide-react";
import type { Locale } from "@/i18n/config";
import { useSiteContent } from "./SiteContentProvider";
import LanguageSwitcher from "./LanguageSwitcher";
import { BrandLogo } from "./BrandAssets";
import { EditControl } from "./EditMode";
export default function Navbar({ locale }: { locale: Locale }) {
  const { content } = useSiteContent();
  const dict = content.translations[locale];
  const [open, setOpen] = useState(false);
  const pathname = usePathname() || `/${locale}`;
  useEffect(() => {
    if (!open) return;
    const closeOnEscape = (event: KeyboardEvent) => {
      if (event.key === "Escape") setOpen(false);
    };
    window.addEventListener("keydown", closeOnEscape);
    return () => window.removeEventListener("keydown", closeOnEscape);
  }, [open]);
  const items = [["", dict.nav.home], ["about", dict.nav.about], ["artists", dict.nav.artists], ["news", dict.nav.news], ["auditions", dict.nav.auditions], ["projects", dict.nav.projects], ["contact", dict.nav.contact]];
  return <><a className="skip-link" href="#main-content">{locale === "es" ? "Saltar al contenido" : "Skip to content"}</a><header className="site-header"><BrandLogo locale={locale} onClick={() => setOpen(false)}/><nav id="primary-navigation" className={`nav-links${open ? " is-open" : ""} edit-control-host`} aria-label={locale === "es" ? "Navegación principal" : "Main navigation"}><EditControl locale={locale} tab="texts" group="nav" label={locale === "es" ? "Navegación" : "Navigation"}/>{items.map(([path, label]) => <Link key={path} href={`/${locale}${path ? `/${path}` : ""}`} aria-current={pathname === `/${locale}${path ? `/${path}` : ""}` ? "page" : undefined} onClick={() => setOpen(false)}>{label}</Link>)}<LanguageSwitcher locale={locale}/></nav><button type="button" className="mobile-nav" onClick={() => setOpen(!open)} aria-label={open ? (locale === "es" ? "Cerrar menú" : "Close menu") : (locale === "es" ? "Abrir menú" : "Open menu")} aria-expanded={open} aria-controls="primary-navigation">{open ? <X size={21}/> : <Menu size={21}/>}</button></header></>;
}
