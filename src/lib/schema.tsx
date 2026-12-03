import { SITE_URL } from "./supabase/env";
import type { Author, SiteSettings } from "./types";
import { authorPath } from "./utils";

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

/** Bylines that name a desk, bureau or news agency rather than a person. */
const ORG_BYLINE = /डेस्क|ब्यूरो|एजेंसी|भाषा|पीटीआई|एएनआई|आईएएनएस|यूएनआई|रॉयटर्स|\b(desk|bureau|agency|news service|PTI|ANI|IANS|UNI|Reuters|AFP|AP)\b/i;

/** Person for an author with a profile page (used on articles and on the author page). */
export function personSchema(a: Author) {
  const url = `${SITE_URL}${authorPath(a.slug)}`;
  return {
    "@type": "Person",
    "@id": `${url}#person`,
    name: a.full_name ?? undefined,
    url,
    image: a.avatar_url ?? undefined,
    description: a.bio ?? undefined,
    worksFor: { "@id": `${SITE_URL}/#organization` },
  };
}

/**
 * NewsArticle `author`: a Person whenever a person wrote the story — linked to
 * their author page when the byline is the author account's own name, name only
 * when a different person's name was typed as the byline. Desks, bureaus and
 * agencies (e.g. "खबर हरतरफ डेस्क", "PTI") are an Organization.
 */
export function articleAuthorSchema(byline: string, author: Author | null) {
  if (ORG_BYLINE.test(byline.trim())) {
    return byline.includes("डेस्क") || /desk/i.test(byline)
      ? { "@type": "Organization", name: byline, url: SITE_URL }
      : { "@type": "Organization", name: byline };
  }
  if (author && (!author.full_name || author.full_name.trim() === byline.trim())) return personSchema(author);
  return { "@type": "Person", name: byline };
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
