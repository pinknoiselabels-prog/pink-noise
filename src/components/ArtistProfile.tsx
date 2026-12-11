"use client";

import Image from "next/image";
import Link from "next/link";
import { ArrowLeft, AtSign, Globe, Link2, Music2, Video } from "lucide-react";
import type { Locale } from "@/i18n/config";
import { resolveMedia } from "@/data/site-content";
import { useSiteContent } from "./SiteContentProvider";

const socialIcons = { AtSign, Globe, Link2, Music2, Video };
const platformLabels: Record<string, Record<Locale, string>> = {
  instagram: { es: "Instagram", en: "Instagram" }, tiktok: { es: "TikTok", en: "TikTok" }, youtube: { es: "YouTube", en: "YouTube" },
  x: { es: "X", en: "X" }, spotify: { es: "Spotify", en: "Spotify" }, "apple-music": { es: "Apple Music", en: "Apple Music" },
  soundcloud: { es: "SoundCloud", en: "SoundCloud" }, facebook: { es: "Facebook", en: "Facebook" }, website: { es: "Sitio web", en: "Website" },
  custom: { es: "Enlace", en: "Link" },
};

export default function ArtistProfile({ locale, slug }: { locale: Locale; slug: string }) {
  const { content } = useSiteContent();
  const artist = content.artists.find((entry) => entry.slug === slug && entry.status === "published");
  const back = locale === "es" ? "Volver a artistas" : "Back to artists";
  if (!artist) return <main id="main-content" className="artist-profile-missing"><p className="eyebrow">PINK NOISE / {locale === "es" ? "ARTISTAS" : "ARTISTS"}</p><h1>{locale === "es" ? "Perfil no disponible" : "Profile unavailable"}</h1><Link className="button" href={`/${locale}/artists/`}><ArrowLeft size={16}/>{back}</Link></main>;
  const directory = content.artists.filter((entry) => entry.status === "published" && entry.slug).sort((a, b) => a.order - b.order);
  const name = artist.name[locale] || artist.name.es;
  const image = resolveMedia(artist.image, content.assets);
  const links = artist.socials.filter((social) => safeUrl(social.url));
  return <main id="main-content" className="artist-profile page-shell">
    <Link className="artist-profile-back" href={`/${locale}/artists/`}><ArrowLeft size={15}/>{back}</Link>
    <article className="artist-profile-layout">
      <div className="artist-profile-photo">{image && <Image src={image} alt={locale === "es" ? `Fotografía de ${name}` : `Photo of ${name}`} width={1000} height={1000} unoptimized/>}</div>
      <div className="artist-profile-copy"><p className="eyebrow">PINK NOISE / {locale === "es" ? "ARTISTA" : "ARTIST"}</p><h1>{name}</h1>
        {artist.realName[locale] && <p className="artist-profile-real-name">{artist.realName[locale]}</p>}
        <dl className="artist-profile-details">{artist.role[locale] && <div><dt>{locale === "es" ? "Rol" : "Role"}</dt><dd>{artist.role[locale]}</dd></div>}{artist.unit[locale] && <div><dt>{locale === "es" ? "Unidad / proyecto" : "Unit / project"}</dt><dd>{artist.unit[locale]}</dd></div>}</dl>
        {artist.description[locale] && <section className="artist-profile-bio"><h2>{locale === "es" ? "Biografía" : "Biography"}</h2><p>{artist.description[locale]}</p></section>}
        {artist.additionalInfo[locale] && <p className="artist-profile-more">{artist.additionalInfo[locale]}</p>}
        {links.length > 0 && <nav className="artist-profile-socials" aria-label={locale === "es" ? "Redes sociales" : "Social links"}>{links.map((social) => { const Icon = socialIcons[social.icon as keyof typeof socialIcons] || Link2; const label = social.label || platformLabels[social.platform]?.[locale] || platformLabels.custom[locale]; return <a key={social.id} href={safeUrl(social.url)!} target="_blank" rel="noopener noreferrer" aria-label={label}><Icon size={18}/><span>{label}</span></a>; })}</nav>}
      </div>
    </article>
    {directory.length > 1 && <nav className="artist-profile-directory" aria-label={locale === "es" ? "Todos los perfiles de artistas" : "All artist profiles"}>
      <div><p className="eyebrow">{locale === "es" ? "DIRECTORIO" : "DIRECTORY"}</p><h2>{locale === "es" ? "Explora los demás perfiles" : "Explore other profiles"}</h2></div>
      <ul>{directory.map((entry) => <li key={entry.id}><Link href={`/${locale}/artists/${entry.slug}/`} aria-current={entry.id === artist.id ? "page" : undefined}>{entry.name[locale] || entry.name.es}<span aria-hidden="true">↗</span></Link></li>)}</ul>
    </nav>}
  </main>;
}

function safeUrl(value: string) { try { const url = new URL(value); return url.protocol === "https:" || url.protocol === "http:" ? url.href : null; } catch { return null; } }
