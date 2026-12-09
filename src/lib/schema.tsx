import { SITE_DESCRIPTION } from "./seo";
import { SITE_URL } from "./supabase/env";
import type { ArticleCard, Author, Category, SiteSettings, Video } from "./types";
import { articlePath, authorPath, categoryPath, videoPath } from "./utils";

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
    // NewsMediaOrganization is a subtype of Organization; naming both lets parsers that
    // only look for the plain "Organization" type still find this node.
    "@type": ["NewsMediaOrganization", "Organization"],
    "@id": `${SITE_URL}/#organization`,
    name: s.site_name,
    alternateName: "Khabar Hartaraf",
    legalName: s.org_legal_name ?? undefined,
    description: s.tagline || SITE_DESCRIPTION,
    url: SITE_URL,
    logo: LOGO,
    image: LOGO,
    foundingDate: s.org_founded ?? undefined,
    areaServed: { "@type": "Country", name: "India" },
    knowsLanguage: "hi-IN",
    sameAs: sameAs.length ? sameAs : undefined,
    email: s.contact_email ?? undefined,
    telephone: s.org_phone ?? undefined,
    contactPoint: s.contact_email || s.org_phone
      ? {
          "@type": "ContactPoint",
          contactType: "customer support",
          email: s.contact_email ?? undefined,
          telephone: s.org_phone ?? undefined,
          url: `${SITE_URL}/contact`,
          availableLanguage: ["hi", "en"],
        }
      : undefined,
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

/**
 * Homepage graph: the page itself (CollectionPage), the stories it shows
 * (ItemList of NewsArticle), the section links (SiteNavigationElement) and the
 * video rail (ItemList of VideoObject). Only describes what is visibly on the page.
 */
export function homePageSchema(s: SiteSettings, stories: ArticleCard[], categories: Category[], videos: Video[], title: string, description: string) {
  const page = `${SITE_URL}/#webpage`;
  const tops = categories.filter((c) => !c.parent_id);
  return {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "CollectionPage",
        "@id": page,
        url: `${SITE_URL}/`,
        name: title,
        description,
        inLanguage: "hi-IN",
        isPartOf: { "@id": `${SITE_URL}/#website` },
        about: { "@id": `${SITE_URL}/#organization` },
        publisher: { "@id": `${SITE_URL}/#organization` },
        primaryImageOfPage: stories[0]?.cover_image_url ? { "@type": "ImageObject", url: stories[0].cover_image_url } : undefined,
        dateModified: toIST(stories[0]?.published_at),
        mainEntity: { "@id": `${SITE_URL}/#top-stories` },
        hasPart: tops.length ? { "@id": `${SITE_URL}/#sections` } : undefined,
      },
      {
        "@type": "ItemList",
        "@id": `${SITE_URL}/#top-stories`,
        name: "प्रमुख खबरें",
        itemListOrder: "https://schema.org/ItemListOrderDescending",
        numberOfItems: stories.length,
        itemListElement: stories.map((a, i) => ({
          "@type": "ListItem",
          position: i + 1,
          item: {
            "@type": "NewsArticle",
            "@id": `${SITE_URL}${articlePath(a)}`,
            url: `${SITE_URL}${articlePath(a)}`,
            headline: a.title,
            description: a.excerpt ?? undefined,
            image: a.cover_image_url ?? undefined,
            datePublished: toIST(a.published_at),
            articleSection: a.category?.name,
            inLanguage: "hi-IN",
            publisher: { "@id": `${SITE_URL}/#organization` },
          },
        })),
      },
      ...(tops.length
        ? [{
            "@type": "SiteNavigationElement",
            "@id": `${SITE_URL}/#sections`,
            name: "सभी सेक्शन",
            hasPart: tops.map((c) => ({ "@type": "WebPage", name: c.name, url: `${SITE_URL}${categoryPath(c.slug)}` })),
          }]
        : []),
      ...(videos.length
        ? [{
            "@type": "ItemList",
            "@id": `${SITE_URL}/#videos`,
            name: "वीडियो",
            itemListElement: videos.map((v, i) => ({
              "@type": "ListItem",
              position: i + 1,
              item: {
                "@type": "VideoObject",
                name: v.title,
                description: v.description ?? v.title,
                thumbnailUrl: [`https://i.ytimg.com/vi/${v.youtube_id}/hqdefault.jpg`],
                uploadDate: toIST(v.created_at),
                embedUrl: `https://www.youtube-nocookie.com/embed/${v.youtube_id}`,
                url: `${SITE_URL}${videoPath(v.slug)}`,
              },
            })),
          }]
        : []),
    ],
  };
}

/** <script type="application/ld+json"> with safe escaping. */
export function JsonLd({ data }: { data: object | object[] }) {
  return <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(data).replace(/</g, "\\u003c") }} />;
}
