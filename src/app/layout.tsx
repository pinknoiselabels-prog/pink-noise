import type { Metadata } from "next";
import { Halant, Nunito_Sans, Oswald, Syne } from "next/font/google";
import { SiteContentProvider } from "@/components/SiteContentProvider";
import { getInitialPublicContent } from "@/lib/content-sync";
import { BrandIconSync } from "@/components/BrandAssets";
import MotionObserver from "@/components/MotionObserver";
import "./globals.css";

const syne = Syne({ subsets: ["latin"], weight: ["400", "500", "600", "700", "800"], display: "swap", variable: "--font-syne-next" });
const oswald = Oswald({ subsets: ["latin"], weight: ["700"], display: "swap", variable: "--font-oswald-next" });
const halant = Halant({ subsets: ["latin"], weight: ["500"], display: "swap", variable: "--font-halant-next" });
const nunitoSans = Nunito_Sans({ subsets: ["latin"], weight: ["400"], display: "swap", variable: "--font-nunito-sans-next" });

export const metadata: Metadata = {
  title: { default: "PINK NOISE", template: "%s | PINK NOISE" },
  description: "PINK NOISE — independent entertainment. A new voice is taking shape.",
  openGraph: { title: "PINK NOISE", description: "Independent entertainment. A new voice is taking shape.", type: "website" },
  icons: {
    icon: [{ url: "/images/branding/icon.png", type: "image/png" }],
    shortcut: ["/images/branding/icon.png"],
    apple: [{ url: "/images/branding/icon.png", type: "image/png" }],
  },
  manifest: "/manifest.webmanifest",
};

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export default async function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  const initialContent = await getInitialPublicContent();
  return <html lang="es" className={`${syne.variable} ${oswald.variable} ${halant.variable} ${nunitoSans.variable}`}><body><SiteContentProvider initialContent={initialContent}><BrandIconSync/><MotionObserver/>{children}</SiteContentProvider></body></html>;
}
