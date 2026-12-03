import Image from "next/image";
import Link from "next/link";
import { getCategories, getCopyrightText, getMenu, getSettings } from "@/lib/data";
import { SocialLinks } from "./SocialLinks";
import { CookieSettingsButton } from "./CookieConsent";
import { Logo } from "./Logo";
import { TRUST_PAGES } from "@/lib/trust-pages";
import { categoryPath } from "@/lib/utils";

export async function Footer() {
  const [settings, categories, footerMenu, copyright] = await Promise.all([
    getSettings(),
    getCategories(),
    getMenu("footer"),
    getCopyrightText(),
  ]);
  return (
    <footer className="mt-12 bg-[#151515] pb-[calc(5rem+env(safe-area-inset-bottom))] text-white/80 md:pb-[env(safe-area-inset-bottom)]">
      <div className="mx-auto grid max-w-site gap-10 px-4 lg:px-6 py-12 md:grid-cols-[1.4fr_1fr_1fr]">
        <div>
          <Link href="/" aria-label={`${settings.site_name} — होम`}>
            <Logo tone="light" className="h-14" alt={settings.site_name} />
          </Link>
          {settings.about && <p className="mt-3 max-w-md text-sm leading-relaxed">{settings.about}</p>}
          {/* Business contact details (Admin → Site settings) */}
          {(settings.org_legal_name || settings.org_address || settings.contact_email || settings.org_phone) && (
            <address className="mt-4 space-y-0.5 text-sm not-italic leading-relaxed">
              {settings.org_legal_name && <p className="font-semibold text-white">{settings.org_legal_name}</p>}
              {settings.org_address && <p>{settings.org_address}</p>}
              {settings.contact_email && (
                <p><a href={`mailto:${settings.contact_email}`} className="hover:text-white">{settings.contact_email}</a></p>
              )}
              {settings.org_phone && (
                <p><a href={`tel:${settings.org_phone.replace(/[^\d+]/g, "")}`} className="hover:text-white">{settings.org_phone}</a></p>
              )}
            </address>
          )}
          <SocialLinks settings={settings} className="mt-5 text-white" />
          {settings.whatsapp_url && (
            <a
              href={settings.whatsapp_url}
              target="_blank"
              rel="noopener noreferrer"
              className="mt-5 inline-block rounded-full bg-[#15803d] px-5 py-2 text-sm font-bold text-white"
            >
              WhatsApp चैनल से जुड़ें
            </a>
          )}
        </div>
        <div>
          <p className="mb-3 font-bold text-white">श्रेणियाँ</p>
          <ul className="grid grid-cols-2 gap-y-2 text-sm">
            {categories.filter((c) => !c.parent_id).map((c) => (
              <li key={c.id}>
                <Link href={categoryPath(c.slug)} className="hover:text-white">{c.name}</Link>
              </li>
            ))}
          </ul>
        </div>
        <div>
          <p className="mb-3 font-bold text-white">जानकारी</p>
          <ul className="space-y-2 text-sm">
            {footerMenu.length > 0
              ? footerMenu.map((m) => (
                  <li key={m.id}>
                    <Link href={m.url} target={m.new_tab ? "_blank" : undefined} className="hover:text-white">{m.label}</Link>
                  </li>
                ))
              : Object.entries(TRUST_PAGES).map(([slug, p]) => (
                  <li key={slug}><Link href={`/${slug}`} className="hover:text-white">{p.title}</Link></li>
                ))}
            <li><Link href="/sitemap" className="hover:text-white">साइटमैप</Link></li>
            <li><a href="/feed.xml" className="hover:text-white">RSS फ़ीड</a></li>
            <li><CookieSettingsButton className="text-left hover:text-white" /></li>
          </ul>
        </div>
      </div>
      <div className="border-t border-white/10">
        <div className="mx-auto flex max-w-site flex-col items-center justify-between gap-2 px-4 py-4 text-xs text-white/60 sm:flex-row lg:px-6">
          {/* Admin → Site settings → Footer copyright */}
          <p className="whitespace-pre-line text-center sm:text-left">{copyright}</p>
          <a
            href="https://www.aisegment.me/"
            target="_blank"
            rel="noopener"
            className="group inline-flex min-h-11 items-center gap-2 hover:text-white"
          >
            <span>Designed &amp; developed by</span>
            <span className="inline-flex items-center rounded-md bg-white px-2 py-1 transition group-hover:ring-2 group-hover:ring-white/40">
              <Image src="/brand/aisegment.webp" alt="AI Segment" width={485} height={108} className="h-4 w-auto" />
            </span>
          </a>
        </div>
      </div>
    </footer>
  );
}
