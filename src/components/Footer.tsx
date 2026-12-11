"use client";
import Link from "next/link";
import { useEffect, useRef } from "react";
import type { Locale } from "@/i18n/config";
import { BrandLogo } from "./BrandAssets";
import { useSiteContent } from "./SiteContentProvider";
import { EditControl } from "./EditMode";
export default function Footer({ locale }: { locale: Locale }) {
  const { content, editMode, activateEditMode } = useSiteContent();
  const tapCount = useRef(0);
  const lastTapAt = useRef(0);
  const resetTimer = useRef<number | null>(null);
  const dict = content.translations[locale];
  const items = [["about", dict.nav.about], ["artists", dict.nav.artists], ["news", dict.nav.news], ["auditions", dict.nav.auditions], ["projects", dict.nav.projects], ["contact", dict.nav.contact]];
  useEffect(() => () => { if (resetTimer.current) window.clearTimeout(resetTimer.current); }, []);
  const countRabbitTap = () => {
    if (editMode) return;
    const now = Date.now();
    if (now - lastTapAt.current > 1800) tapCount.current = 0;
    lastTapAt.current = now;
    tapCount.current += 1;
    if (resetTimer.current) window.clearTimeout(resetTimer.current);
    if (tapCount.current === 10) {
      tapCount.current = 0;
      lastTapAt.current = 0;
      resetTimer.current = null;
      activateEditMode("Developer Mode Unlocked");
      return;
    }
    resetTimer.current = window.setTimeout(() => { tapCount.current = 0; lastTapAt.current = 0; resetTimer.current = null; }, 1800);
  };
  return <footer className="site-footer edit-control-host"><EditControl locale={locale} tab="texts" group="general" label={locale === "es" ? "Texto institucional del pie" : "Institutional footer copy"}/><div className="footer-brand-column"><div className="footer-brand-trigger-area"><BrandLogo locale={locale} footer/><button className="footer-dev-trigger" type="button" aria-hidden="true" tabIndex={-1} onClick={(event) => { event.preventDefault(); event.stopPropagation(); countRabbitTap(); }}/></div><p>{dict.footer}</p></div><nav className="footer-links" aria-label={locale === "es" ? "Navegación del pie" : "Footer navigation"}>{items.map(([path, label]) => <Link href={`/${locale}/${path}`} key={path}>{label}</Link>)}</nav></footer>;
}
