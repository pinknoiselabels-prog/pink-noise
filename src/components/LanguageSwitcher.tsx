"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import type { Locale } from "@/i18n/config";
export default function LanguageSwitcher({ locale }: { locale: Locale }) {
  const pathname = usePathname() || `/${locale}`;
  const target = (next: Locale) => {
    const section = pathname.replace(/^\/(es|en)(?=\/|$)/, "").replace(/^\/+|\/+$/g, "");
    return `/${next}${section ? `/${section}` : ""}/`;
  };
  return <div className="language-switch" aria-label="Language"><Link href={target("es")} aria-current={locale === "es"}>ES</Link><span aria-hidden="true">/</span><Link href={target("en")} aria-current={locale === "en"}>EN</Link></div>;
}
