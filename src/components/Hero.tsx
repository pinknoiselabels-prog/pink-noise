import Link from "next/link";
import Image from "next/image";
import { ArrowDownRight, ArrowRight } from "lucide-react";
import type { Dictionary } from "@/types";
import type { Locale } from "@/i18n/config";
import { EditControl } from "@/components/EditMode";
export default function Hero({ locale, dict, icon }: { locale: Locale; dict: Dictionary; icon: string }) {
  const iconSrc = icon;
  return <section className="hero edit-control-host"><EditControl locale={locale} tab="texts" group="home" label={locale === "es" ? "Titulares de la portada" : "Homepage headlines"}/><div><p className="eyebrow">{dict.home.eyebrow}</p><h1 className="brand-text">PINK<br/><span>NOISE</span></h1><p className="hero-copy">{dict.home.headline}</p><p className="section-intro">{dict.home.intro}</p><div className="cta-row"><Link className="button button-primary" href={`/${locale}/about`}>{dict.home.discover}<ArrowRight size={15}/></Link><Link className="button" href={`/${locale}/auditions`}>{dict.home.auditions}<ArrowDownRight size={15}/></Link></div></div><div className="hero-art edit-control-host"><EditControl locale={locale} tab="brand" label={locale === "es" ? "Icono de portada" : "Hero icon"}/><Image className="hero-brand-icon" src={iconSrc} alt={locale === "es" ? "Icono oficial de PINK NOISE" : "Official PINK NOISE icon"} width={1536} height={1024} unoptimized/><span className="art-star" aria-hidden="true">✳</span></div></section>;
}
