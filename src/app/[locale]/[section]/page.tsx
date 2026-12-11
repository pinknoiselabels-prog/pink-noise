import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { isLocale, routeKeys, type RouteKey } from "@/i18n/config";
import { getDictionary } from "@/i18n";
import SectionContent from "@/components/SectionContent";

export const dynamicParams = false;
export function generateStaticParams() { return routeKeys.filter((route): route is Exclude<RouteKey, ""> => route !== "").map((section) => ({ section })); }
export async function generateMetadata({ params }: { params: Promise<{ locale: string; section: string }> }): Promise<Metadata> {
  const { locale, section } = await params;
  if (!isLocale(locale) || !routeKeys.includes(section as RouteKey) || !section) return {};
  const dict = getDictionary(locale);
  return { title: dict.nav[section as keyof typeof dict.nav] };
}
export default async function SectionPage({ params }: { params: Promise<{ locale: string; section: string }> }) {
  const { locale, section } = await params;
  if (!isLocale(locale) || !routeKeys.includes(section as RouteKey) || !section) notFound();
  return <SectionContent locale={locale} section={section as Exclude<RouteKey, "">}/>;
}
