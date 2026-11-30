import type { ArticleCard } from "./types";
import { SITE_URL } from "./supabase/env";
import { articlePath } from "./utils";

const esc = (s: string) =>
  s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;").replace(/'/g, "&apos;");

type FeedItem = ArticleCard & { author_name: string | null; updated_at: string };

/** RFC 822 date in IST, e.g. "Mon, 30 Nov 2026 13:46:00 +0530". */
function rfc822IST(iso: string) {
  const s = new Date(new Date(iso).getTime() + 330 * 60_000).toUTCString(); // "Mon, 30 Nov 2026 13:46:00 GMT"
  return s.replace(/GMT$/, "+0530");
}

/** RSS 2.0 with media:content images (picked up by Google News, Feedly, Dailyhunt etc.). */
export function buildRss(opts: { title: string; link: string; selfUrl: string; description: string; items: FeedItem[] }) {
  const items = opts.items
    .map((a) => {
      const link = `${SITE_URL}${encodeURI(articlePath(a))}`;
      return `  <item>
    <title>${esc(a.title)}</title>
    <link>${link}</link>
    <guid isPermaLink="true">${link}</guid>
    ${a.published_at ? `<pubDate>${rfc822IST(a.published_at)}</pubDate>` : ""}
    ${a.author_name ? `<dc:creator>${esc(a.author_name)}</dc:creator>` : ""}
    ${a.category ? `<category>${esc(a.category.name)}</category>` : ""}
    ${a.excerpt ? `<description>${esc(a.excerpt)}</description>` : ""}
    ${a.cover_image_url ? `<media:content url="${esc(a.cover_image_url)}" medium="image" />` : ""}
  </item>`;
    })
    .join("\n");

  const xml = `<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0" xmlns:atom="http://www.w3.org/2005/Atom" xmlns:dc="http://purl.org/dc/elements/1.1/" xmlns:media="http://search.yahoo.com/mrss/">
<channel>
  <title>${esc(opts.title)}</title>
  <link>${opts.link}</link>
  <atom:link href="${opts.selfUrl}" rel="self" type="application/rss+xml" />
  <description>${esc(opts.description)}</description>
  <language>hi-IN</language>
  <image><url>${SITE_URL}/brand/icon-192.png</url><title>${esc(opts.title)}</title><link>${opts.link}</link></image>
  ${opts.items[0]?.published_at ? `<lastBuildDate>${rfc822IST(opts.items[0].published_at)}</lastBuildDate>` : ""}
${items}
</channel>
</rss>`;
  return new Response(xml, {
    headers: { "Content-Type": "application/rss+xml; charset=utf-8", "Cache-Control": "public, max-age=300" },
  });
}
