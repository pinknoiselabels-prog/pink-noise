import type { Metadata } from "next";
import { notFound } from "next/navigation";
import ArtistProfile from "@/components/ArtistProfile";
import { getInitialPublicContent } from "@/lib/content-sync";
import { isLocale } from "@/i18n/config";

export const dynamic = "force-dynamic";

export async function generateMetadata({ params }: { params: Promise<{ locale: string; slug: string }> }): Promise<Metadata> {
  const { locale: localeValue, slug } = await params;
  if (!isLocale(localeValue)) return {};
  const content = await getInitialPublicContent();
  const artist = content?.artists.find((entry) => entry.slug === slug && entry.status === "published");
  if (!artist) return { title: localeValue === "es" ? "Perfil de artista" : "Artist profile" };
  const name = artist.name[localeValue] || artist.name.es;
  return { title: name, description: artist.description[localeValue] || undefined, openGraph: { title: `${name} | PINK NOISE`, description: artist.description[localeValue] || undefined, type: "profile" } };
}

export default async function ArtistProfilePage({ params }: { params: Promise<{ locale: string; slug: string }> }) {
  const { locale: localeValue, slug } = await params;
  if (!isLocale(localeValue) || !/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug)) notFound();
  return <ArtistProfile locale={localeValue} slug={slug}/>;
}
