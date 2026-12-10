import type { Metadata } from "next";

export const SITE_NAME = "खबर हरतरफ";
export const HOME_TITLE = "खबर हरतरफ – Hindi News, ताज़ा खबरें, Breaking News in Hindi";
/**
 * The site's sections as named in copy (meta description, manifest, llms.txt).
 * Keep in step with Admin → Categories: name only sections that exist, or the
 * description promises pages search engines and readers can't find.
 */
export const SECTIONS_PHRASE = "राजनीति, दुनिया और एंटरटेनमेंट";
export const SITE_DESCRIPTION = `खबर हरतरफ पर पढ़ें ${SECTIONS_PHRASE} की ताज़ा हिंदी खबरें।`;

/** Open Graph defaults every page shares. A page's own `openGraph` replaces the layout's, so these are repeated here. */
export const OG_BASE = { type: "website", locale: "hi_IN", siteName: SITE_NAME } as const;

/**
 * Site-wide share image (src/app/opengraph-image.png, 1200×630). Next adds that
 * file only where a page doesn't set its own openGraph, so pages that do must
 * list it themselves. Resolved against metadataBase to an absolute URL.
 */
export const DEFAULT_OG_IMAGE = {
  url: "/opengraph-image.png",
  width: 1200,
  height: 630,
  alt: "खबर हरतरफ – हर खबर, हर तरफ से",
};

type PageMetaInput = {
  title: string;
  description: string;
  /** Canonical path, also used as og:url. */
  path: string;
  /** Extra alternates (e.g. RSS) merged next to the canonical. */
  alternates?: Metadata["alternates"];
};

/**
 * Title, meta description, canonical and matching Open Graph tags in one go,
 * so shared links (WhatsApp, Facebook, X) show the page's own title and summary.
 * `title` gets the "| खबर हरतरफ" template in <title>; og:title stays plain.
 */
export function pageMetadata({ title, description, path, alternates }: PageMetaInput): Metadata {
  return {
    title,
    description,
    alternates: { ...alternates, canonical: path },
    openGraph: { ...OG_BASE, url: path, title, description, images: [DEFAULT_OG_IMAGE] },
  };
}

/**
 * Meta description for page N of a listing: page 1 keeps the text as is, later
 * pages say which page they are, so every paginated URL has its own description.
 */
export function pagedDescription(text: string, page: number) {
  if (page <= 1) return text;
  return `पेज ${page}: ${truncateWords(text, 150)}`;
}

/** Shortens text to at most `max` characters, ending on a whole word, with "…" when cut. */
export function truncateWords(text: string, max = 160) {
  const t = text.replace(/\s+/g, " ").trim();
  if (t.length <= max) return t;
  const cut = t.slice(0, max - 1);
  const space = cut.lastIndexOf(" ");
  return `${(space > max * 0.6 ? cut.slice(0, space) : cut).replace(/[\s,;:–-]+$/, "")}…`;
}
