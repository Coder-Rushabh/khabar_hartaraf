import { SITE_URL } from "./supabase/env";

/** Client-safe helpers for the link SEO policy (see lib/links.ts). */

export type Follow = "dofollow" | "nofollow";

const siteHost = hostOf(SITE_URL)?.replace(/^www\./, "");

function hostOf(url: string) {
  try {
    return new URL(url).hostname.toLowerCase();
  } catch {
    return null;
  }
}

/**
 * Editors often type a bare domain ("aisegment.in", "www.x.com/page"). Browsers
 * would treat that as a path on OUR site, so give it https://.
 */
export function normalizeHref(href: string) {
  const h = href.trim();
  if (!h || /^[a-z][a-z0-9+.-]*:/i.test(h) || /^[/#?.]/.test(h)) return h;
  if (/^[a-z0-9-]+(\.[a-z0-9-]+)*\.[a-z]{2,}(?::\d+)?(?=$|[/?#])/i.test(h)) return `https://${h}`;
  return h;
}

/** Relative links, #anchors and links to our own domain count as internal. */
export function isInternalHref(href: string | undefined | null, extraHost?: string) {
  if (!href) return true;
  const h = normalizeHref(href);
  if (/^(mailto|tel):/i.test(h)) return false;
  if (h.startsWith("#") || h.startsWith("?")) return true;
  if (h.startsWith("/") && !h.startsWith("//")) return true;
  const host = hostOf(h.startsWith("//") ? `https:${h}` : h)?.replace(/^www\./, "");
  if (!host) return true; // relative like "foo/bar"
  return host === siteHost || (!!extraHost && host === extraHost.replace(/^www\./, ""));
}
