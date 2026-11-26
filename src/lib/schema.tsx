import { SITE_URL } from "./supabase/env";
import type { SiteSettings } from "./types";

/** ISO 8601 in Indian Standard Time, e.g. 2026-11-26T10:30:00+05:30 */
export function toIST(iso: string | null | undefined) {
  if (!iso) return undefined;
  const d = new Date(new Date(iso).getTime() + 330 * 60_000);
  return d.toISOString().replace(/\.\d{3}Z$/, "+05:30");
}

export const LOGO = { "@type": "ImageObject", url: `${SITE_URL}/brand/logo.png`, width: 748, height: 176 } as const;

export function organizationSchema(s: SiteSettings) {
  const sameAs = [s.facebook_url, s.instagram_url, s.twitter_url, s.youtube_url, s.telegram_url, s.whatsapp_url].filter(Boolean);
  return {
    "@context": "https://schema.org",
    "@type": "NewsMediaOrganization",
    "@id": `${SITE_URL}/#organization`,
    name: s.site_name,
    legalName: s.org_legal_name ?? undefined,
    url: SITE_URL,
    logo: LOGO,
    sameAs: sameAs.length ? sameAs : undefined,
    email: s.contact_email ?? undefined,
    telephone: s.org_phone ?? undefined,
    address: s.org_address ? { "@type": "PostalAddress", streetAddress: s.org_address, addressCountry: "IN" } : undefined,
    publishingPrinciples: `${SITE_URL}/editorial-policy`,
    correctionsPolicy: `${SITE_URL}/corrections`,
    verificationFactCheckingPolicy: `${SITE_URL}/fact-checking-policy`,
    ownershipFundingInfo: `${SITE_URL}/ownership`,
    masthead: `${SITE_URL}/about`,
  };
}

export function websiteSchema(s: SiteSettings) {
  return {
    "@context": "https://schema.org",
    "@type": "WebSite",
    "@id": `${SITE_URL}/#website`,
    name: s.site_name,
    url: SITE_URL,
    inLanguage: "hi-IN",
    publisher: { "@id": `${SITE_URL}/#organization` },
    potentialAction: {
      "@type": "SearchAction",
      target: { "@type": "EntryPoint", urlTemplate: `${SITE_URL}/search?q={search_term_string}` },
      "query-input": "required name=search_term_string",
    },
  };
}

export function breadcrumbSchema(items: { name: string; path: string }[]) {
  return {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: [{ name: "होम", path: "/" }, ...items].map((it, i) => ({
      "@type": "ListItem",
      position: i + 1,
      name: it.name,
      item: `${SITE_URL}${it.path === "/" ? "" : it.path}`,
    })),
  };
}

/** <script type="application/ld+json"> with safe escaping. */
export function JsonLd({ data }: { data: object | object[] }) {
  return <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(data).replace(/</g, "\\u003c") }} />;
}
