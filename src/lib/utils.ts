export function cn(...classes: Array<string | false | null | undefined>) {
  return classes.filter(Boolean).join(" ");
}

// URL slugs and the tag-slug rule live in ./slug (shared with the News Desk worker).
export { SLUG_RE, TAG_SLUG_MAX, slugify, tagSlug, transliterate } from "./slug";

/** Segment used for articles that have no category: /news/<slug> */
export const UNCATEGORIZED = "news";

/** Trust pages live at the top level: /about, /contact … */
export const TRUST_PAGE_SLUGS = [
  "about", "contact", "editorial-policy", "fact-checking-policy", "corrections", "ownership",
  "privacy-policy", "cookie-policy", "terms", "disclaimer", "copyright-policy", "grievance",
  "advertise", "careers",
] as const;

/**
 * Top-level paths owned by fixed routes; a category can't use these slugs
 * or its URLs (/<category>/<post>) would be shadowed.
 */
export const RESERVED_SLUGS = new Set<string>([
  "admin", "api", "search", "latest", "trending", "topic", "tag", "author",
  "live", "video", "videos", "photos", "web-stories", "info", "category",
  "feed", "rss", "amp", "sitemap", "news-sitemap", "_next", UNCATEGORIZED, ...TRUST_PAGE_SLUGS,
]);

type CatRef = { slug: string; parent?: { slug: string } | null } | null | undefined;

/** Top-level section an article lives under (a sub-category's articles use the parent). */
export function sectionSlug(category: CatRef) {
  return category?.parent?.slug ?? category?.slug ?? UNCATEGORIZED;
}

/**
 * Canonical article URL: /<post-slug>/<article-no>, e.g. /maharashtra-politics-update/125.
 * The number is permanent; the slug part is cosmetic (a wrong/old slug 301s to this).
 * Never-published drafts have no number yet and fall back to the old /<section>/<slug>.
 */
export function articlePath(a: { slug: string; article_no?: number | null; category?: CatRef }) {
  return a.article_no ? `/${a.slug}/${a.article_no}` : `/${sectionSlug(a.category)}/${a.slug}`;
}

/** /politics  or  /india/uttar-pradesh */
export function categoryPath(c: string | { slug: string; parent?: { slug: string } | null }) {
  if (typeof c === "string") return `/${c}`;
  return c.parent ? `/${c.parent.slug}/${c.slug}` : `/${c.slug}`;
}

export const topicPath = (tag: string) => `/topic/${tag}`;
export const authorPath = (slug: string) => `/author/${slug}`;
export const videoPath = (slug: string) => `/video/${slug}`;

export function safeDecode(value: string) {
  try {
    return decodeURIComponent(value);
  } catch {
    return value;
  }
}

const dateFmt = new Intl.DateTimeFormat("hi-IN", {
  day: "numeric",
  month: "short",
  year: "numeric",
  timeZone: "Asia/Kolkata",
});

const dateTimeFmt = new Intl.DateTimeFormat("hi-IN", {
  day: "numeric",
  month: "long",
  year: "numeric",
  hour: "numeric",
  minute: "2-digit",
  timeZone: "Asia/Kolkata",
});

export function formatDate(iso: string | null | undefined) {
  return iso ? dateFmt.format(new Date(iso)) : "";
}

export function formatDateTime(iso: string | null | undefined) {
  return iso ? dateTimeFmt.format(new Date(iso)) : "";
}

export function readingMinutes(html: string) {
  const words = html.replace(/<[^>]+>/g, " ").split(/\s+/).filter(Boolean).length;
  return Math.max(1, Math.round(words / 200));
}

export function formatViews(n: number) {
  return new Intl.NumberFormat("hi-IN", { notation: "compact" }).format(n);
}

/** next/image only optimizes hosts listed in next.config.ts; others render as-is. */
export function canOptimize(src: string) {
  try {
    const host = new URL(src).hostname;
    const supabaseHost = process.env.NEXT_PUBLIC_SUPABASE_URL
      ? new URL(process.env.NEXT_PUBLIC_SUPABASE_URL).hostname
      : "";
    return (
      host === supabaseHost ||
      host.endsWith(".supabase.co") ||
      host === "i.ytimg.com" ||
      host.endsWith("picsum.photos")
    );
  } catch {
    return false;
  }
}

export function stripHtml(html: string) {
  return html.replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim();
}

const adminDateFmt = new Intl.DateTimeFormat("en-IN", {
  day: "numeric",
  month: "short",
  year: "numeric",
  hour: "numeric",
  minute: "2-digit",
  timeZone: "Asia/Kolkata",
});

/** English date/time for the admin panel. */
export function adminDate(iso: string | null | undefined) {
  return iso ? adminDateFmt.format(new Date(iso)) : "—";
}

// ---------------------------------------------------------------------------

/** Footer copyright used when Admin → Site settings leaves it empty. */
export const DEFAULT_COPYRIGHT = "© {years} {site_name}. सर्वाधिकार सुरक्षित।";

/** Current calendar year in India. */
export function currentYearIST(now = new Date()) {
  return Number(new Intl.DateTimeFormat("en-IN", { year: "numeric", timeZone: "Asia/Kolkata" }).format(now));
}

/**
 * Fill the footer copyright template:
 *   {year} → current year, {years} → "start–current" (or just current),
 *   {site_name} → site name. Unknown placeholders are left as typed.
 */
export function formatCopyright(
  template: string | null | undefined,
  opts: { siteName: string; founded?: string | null; year: number },
) {
  const start = Number(opts.founded?.match(/\d{4}/)?.[0]);
  const years = start && start < opts.year ? `${start}–${opts.year}` : String(opts.year);
  return (template?.trim() || DEFAULT_COPYRIGHT).replace(/\{(year|years|site_name)\}/gi, (_, key: string) => {
    switch (key.toLowerCase()) {
      case "year": return String(opts.year);
      case "years": return years;
      default: return opts.siteName;
    }
  });
}

/**
 * Text colour for a label on an editor-chosen background (category colours):
 * white when it reaches WCAG AA 4.5:1, otherwise near-black.
 */
export function readableTextOn(bg: string | null | undefined) {
  const m = /^#?([0-9a-f]{3}|[0-9a-f]{6})$/i.exec(bg?.trim() ?? "");
  if (!m) return "#ffffff";
  const h = m[1].length === 3 ? [...m[1]].map((c) => c + c).join("") : m[1];
  const lum = [0, 2, 4]
    .map((i) => parseInt(h.slice(i, i + 2), 16) / 255)
    .map((v) => (v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4))
    .reduce((sum, v, i) => sum + v * [0.2126, 0.7152, 0.0722][i], 0);
  return 1.05 / (lum + 0.05) >= 4.5 ? "#ffffff" : "#111111";
}
