import { BrandLogo } from "@/components/BrandAssets";
import Link from "next/link";
export default function EntryPage() {
  return <main className="entry-screen"><BrandLogo locale="es"/><p className="eyebrow">IN DEVELOPMENT</p><h1 className="brand-text">PINK NOISE</h1><p className="entry-copy">A new voice is taking shape.</p><div className="entry-languages"><Link href="/es/">ESPAÑOL <span>↗</span></Link><Link href="/en/">ENGLISH <span>↗</span></Link></div><span className="entry-orbit" aria-hidden="true">PN</span></main>;
}
