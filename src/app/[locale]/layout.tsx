import type { Metadata } from "next";
import { notFound } from "next/navigation";
import Navbar from "@/components/Navbar";
import Footer from "@/components/Footer";
import { isLocale, locales, type Locale } from "@/i18n/config";

export const generateStaticParams = () => locales.map((locale) => ({ locale }));
export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }): Promise<Metadata> {
  const { locale } = await params;
  if (!isLocale(locale)) return {};
  return { title: { default: locale === "es" ? "Inicio" : "Home", template: "%s | PINK NOISE" }, description: locale === "es" ? "Un espacio para las ideas, el talento y las historias que merecen ser escuchadas." : "A space for ideas, talent, and stories that deserve to be heard.", alternates: { languages: { es: "/es/", en: "/en/" } }, openGraph: { title: "PINK NOISE", description: locale === "es" ? "PINK NOISE está tomando forma." : "PINK NOISE is taking shape.", locale: locale === "es" ? "es_ES" : "en_US", type: "website" } };
}
export default async function LocaleLayout({ children, params }: Readonly<{ children: React.ReactNode; params: Promise<{ locale: string }> }>) {
  const { locale: value } = await params;
  if (!isLocale(value)) notFound();
  const locale: Locale = value;
  return <><Navbar locale={locale}/>{children}<Footer locale={locale}/></>;
}
