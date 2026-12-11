"use client";
import Link from "next/link";
import Image from "next/image";
import { ArrowUpRight } from "lucide-react";
import type { Locale, RouteKey } from "@/i18n/config";
import { useSiteContent } from "./SiteContentProvider";
import { EditControl } from "@/components/EditMode";
import AuditionsPublic from "@/components/AuditionsPublic";
import { resolveMedia, type ArtistEntry, type NewsEntry, type ProjectEntry, type AuditionEntry, type ManagementEntry, type ReleaseEntry, type SiteContent } from "@/data/site-content";

export default function SectionContent({ locale, section }: { locale: Locale; section: Exclude<RouteKey, ""> }) {
  const { content } = useSiteContent();
  const dict = content.translations[locale];
  const page = dict.pages[section];
  const image = (ref: string) => resolveMedia(ref, content.assets);
  const items = section === "artists" ? [...content.artists.filter((item) => item.status === "published")].sort((a, b) => a.order - b.order) : section === "news" ? content.news.filter((item) => item.status === "published") : section === "projects" ? content.projects.filter((item) => item.status === "published") : [];
  return <main id="main-content" className="page-shell"><header className="inner-hero edit-control-host"><EditControl locale={locale} tab="texts" group={section} label={locale === "es" ? `Textos de ${page.title}` : `${page.title} copy`}/><p className="eyebrow">{page.eyebrow}</p><h1>{page.title}</h1><p className="section-intro">{page.intro}</p></header><section className="section">{page.blocks.map(([heading, text], index)=><article className="content-block edit-control-host" key={`${heading}-${index}`}><EditControl locale={locale} tab="texts" group={section} label={heading}/><h2>{heading}</h2><p>{text}</p></article>)}{section === "auditions" && <AuditionsPublic locale={locale} />}{section === "about" && <><ManagementSection locale={locale} entries={content.management} assets={content.assets}/><ReleaseCatalog locale={locale} releases={content.releases} assets={content.assets}/></>}{(items as Array<ArtistEntry | NewsEntry | ProjectEntry>).length > 0 && <div className="feature-grid">{items.map((item) => {
    const title = "name" in item ? item.name[locale] : item.title[locale];
    const summary = "description" in item ? item.description[locale] : item.summary[locale];
    const rawDate = "date" in item ? (item as NewsEntry | AuditionEntry).date : "";
    const date = typeof rawDate === "string" ? rawDate : rawDate && typeof rawDate === "object" ? rawDate[locale] : "";
    const reference = "image" in item ? image(item.image) : "";
    const isArtist = "name" in item;
    return <article className={`feature-card public-record edit-control-host${isArtist ? " artist-directory-card" : ""}`} key={item.id}><EditControl locale={locale} tab={section as "artists" | "news" | "projects"} recordId={item.id} label={title || (isArtist ? item.name.es : item.title.es)}/>{reference ? isArtist && item.slug ? <Link href={`/${locale}/artists/${item.slug}/`} aria-label={title}><Image className="artist-directory-photo" src={reference} alt={locale === "es" ? `Fotografía de ${title}` : `Photo of ${title}`} width={900} height={900} unoptimized/></Link> : <Image className={isArtist ? "artist-directory-photo" : "content-feature-image"} src={reference} alt={title} width={isArtist ? 900 : 1200} height={isArtist ? 900 : 800} unoptimized/> : <span className="placeholder">{dict.placeholder}</span>}{date && <time>{date}</time>}{"progressStatus" in item && <p className={`project-progress-badge is-${item.progressStatus}`}>{locale === "es" ? ({"in-progress":"En proceso",cancelled:"Cancelado",remade:"Rehecho",published:"Publicado"}[item.progressStatus]) : ({"in-progress":"In progress",cancelled:"Cancelled",remade:"Remade",published:"Published"}[item.progressStatus])}</p>}{"originalSong" in item && item.originalSong && <p className="project-original-song"><strong>{locale === "es" ? "Canción original:" : "Original song:"}</strong> {item.originalSong}</p>}<h3>{isArtist && item.slug ? <Link href={`/${locale}/artists/${item.slug}/`}>{title || item.name.es}</Link> : title || (isArtist ? item.name.es : item.title.es)}</h3>{isArtist && item.realName[locale] && <p className="artist-directory-real-name">{item.realName[locale]}</p>}{isArtist && item.role[locale] && <p className="artist-directory-role">{item.role[locale]}</p>}{summary && <p>{summary}</p>}{isArtist && item.unit[locale] && <p>{item.unit[locale]}</p>}{"body" in item && item.body[locale] && <p>{item.body[locale]}</p>}</article>;
  })}</div>}{section === "auditions" && content.auditions[locale].filter((item) => item.status === "published").length > 0 && <div className="feature-grid">{content.auditions[locale].filter((item) => item.status === "published").map((item) => <article className="feature-card edit-control-host" key={item.id} data-record-id={item.id}><EditControl locale={locale} tab="auditions" recordId={item.id} label={item.title[locale]}/><time>{item.date[locale]}</time><h3>{item.title[locale]}</h3><p>{item.description[locale]}</p><p>{item.requirements[locale]}</p>{item.instructions[locale] && <p>{item.instructions[locale]}</p>}{item.link && <a href={item.link} target="_blank" rel="noreferrer">{locale === "es" ? "Más información" : "More information"}</a>}</article>)}</div>}{section === "contact" && <ContactSection locale={locale}/>}</section></main>;
}

function ManagementSection({ locale, entries, assets }: { locale: Locale; entries: ManagementEntry[]; assets: SiteContent["assets"] }) {
  const labels = locale === "es" ? { title: "OUR MANAGEMENT", former: "Dirección anterior", current: "Dirección actual", period: "Periodo" } : { title: "OUR MANAGEMENT", former: "Former Management", current: "Current Management", period: "Period" };
  return <section className="management-section">
    <p className="section-kicker">{labels.title}</p>
    {(["former", "current"] as const).map((category) => <div className="management-group" key={category}>
      <h2>{labels[category]}</h2>
      <div className="management-grid">
        {entries.filter((entry) => entry.category === category).map((entry) => {
          const portrait = resolveMedia(entry.photo, assets);
          return <article className={`management-card edit-control-host${portrait ? " has-photo" : ""}`} key={entry.id} data-record-id={entry.id}>
            <EditControl locale={locale} tab="management" recordId={entry.id} label={entry.name}/>
            {portrait && <Image src={portrait} alt="" width={600} height={700} unoptimized/>}
            <div><h3>{entry.name}</h3><p className="management-role">{entry.role[locale]}</p>
              {entry.period && <p><span>{labels.period}: </span>{entry.period}</p>}
              {entry.bio[locale] && <p>{entry.bio[locale]}</p>}
              {entry.socials.filter((social) => social.label && social.url).map((social) => <a href={social.url} target="_blank" rel="noreferrer" key={social.id}>{social.label}<ArrowUpRight size={14}/></a>)}
            </div>
          </article>;
        })}
      </div>
    </div>)}
  </section>;
}

function ReleaseCatalog({ locale, releases, assets }: { locale: Locale; releases: ReleaseEntry[]; assets: SiteContent["assets"] }) {
  const labels = locale === "es" ? { title: "Lanzamientos destacados", original: "Canción original", artist: "Artista original", type: "Tipo", date: "Fecha", credits: "Créditos", first: "Primer lanzamiento", known: "Lanzamiento más conocido", latest: "Lanzamiento más reciente", listen: "Escuchar" } : { title: "Selected releases", original: "Original song", artist: "Original artist", type: "Type", date: "Date", credits: "Credits", first: "First release", known: "Best-known release", latest: "Most recent release", listen: "Listen" };
  const historyLabel = (release: ReleaseEntry) => release.history ? labels[release.history] : "";
  return <section id="releases" className="release-section">
    <p className="section-kicker">{labels.title}</p>
    <div className="release-grid">
      {releases.filter((release) => release.status === "published").map((release) => {
        const cover = resolveMedia(release.cover, assets);
        return <article className={`release-card edit-control-host${release.featured ? " is-featured" : ""}`} key={release.id} data-record-id={release.id}>
          <EditControl locale={locale} tab="releases" recordId={release.id} label={release.title}/>
          {cover && <Image src={cover} alt="" width={800} height={800} unoptimized/>}
          <div className="release-copy">
            {historyLabel(release) && <p className="release-highlight">{historyLabel(release)}</p>}
            <h3>{release.title}</h3>
            <dl>
              <div><dt>{labels.original}</dt><dd>{release.originalSong}</dd></div>
              {release.originalArtist && <div><dt>{labels.artist}</dt><dd>{release.originalArtist}</dd></div>}
              <div><dt>{labels.type}</dt><dd>{release.productionType[locale]}</dd></div>
              {release.date && <div><dt>{labels.date}</dt><dd>{release.date}</dd></div>}
            </dl>
            {release.description[locale] && <p>{release.description[locale]}</p>}
            {release.credits[locale] && <p><strong>{labels.credits}: </strong>{release.credits[locale]}</p>}
            {release.listenUrl && <a href={release.listenUrl} target="_blank" rel="noreferrer">{labels.listen}<ArrowUpRight size={14}/></a>}
          </div>
        </article>;
      })}
    </div>
  </section>;
}

function ContactSection({ locale }: { locale: Locale }) {
  const { content } = useSiteContent();
  const contact = content.contact[locale];
  const dict = content.translations[locale];
  return <section className="contact-details edit-control-host"><EditControl locale={locale} tab="contact" label={locale === "es" ? "Contacto y redes" : "Contact and social links"}/><h2>{dict.nav.contact}</h2>{contact.email ? <p><a href={`mailto:${contact.email}`}>{contact.email}</a></p> : <p className="placeholder">{dict.placeholder}</p>}{contact.socials.map((item) => <p key={item.id}><Link href={item.url}>{item.label}<ArrowUpRight size={14}/></Link></p>)}</section>;
}
