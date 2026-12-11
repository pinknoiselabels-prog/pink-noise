import Link from "next/link";
import { ArrowUpRight } from "lucide-react";
import { EditControl } from "@/components/EditMode";
export default function NewsCard({ locale }: { locale: "es" | "en" }) { return <article className="feature-card edit-control-host"><EditControl locale={locale} tab="news" label={locale === "es" ? "Noticias" : "News"}/><span className="placeholder">{locale === "es" ? "Sin publicaciones" : "No posts yet"}</span><h3>{locale === "es" ? "Noticias" : "News"}</h3><p>{locale === "es" ? "Los anuncios oficiales aparecerán aquí." : "Official announcements will appear here."}</p><Link className="card-arrow" href={`/${locale}/news`} aria-label={locale === "es" ? "Ver noticias" : "View news"}><ArrowUpRight/></Link></article>; }
