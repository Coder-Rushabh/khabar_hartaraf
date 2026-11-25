export function cn(...classes: Array<string | false | null | undefined>) {
  return classes.filter(Boolean).join(" ");
}

/** Keeps Devanagari letters + vowel signs, latin letters and digits. */
export function slugify(input: string) {
  return input
    .normalize("NFC")
    .toLowerCase()
    .trim()
    .replace(/[^\p{L}\p{M}\p{N}]+/gu, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 120);
}

/** Segment used for articles that have no category: /news/<slug> */
export const UNCATEGORIZED = "news";

/**
 * Top-level paths owned by fixed routes; a category can't use these slugs
 * or its URLs (/<category>/<post>) would be shadowed.
 */
export const RESERVED_SLUGS = new Set([
  "admin", "api", "search", "videos", "tag", "info", "category", "feed.xml",
  "sitemap.xml", "robots.txt", "_next", "favicon.ico", UNCATEGORIZED,
]);

/** Canonical article URL: /<category-slug>/<post-slug> */
export function articlePath(a: { slug: string; category?: { slug: string } | null }) {
  return `/${a.category?.slug ?? UNCATEGORIZED}/${a.slug}`;
}

export function categoryPath(slug: string) {
  return `/${slug}`;
}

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
