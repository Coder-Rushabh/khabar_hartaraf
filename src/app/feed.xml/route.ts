import { getLatest, getSettings } from "@/lib/data";
import { SITE_URL } from "@/lib/supabase/env";
import { articlePath } from "@/lib/utils";

const esc = (s: string) =>
  s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

export async function GET() {
  const [articles, settings] = await Promise.all([getLatest(50), getSettings()]);
  const items = articles
    .map((a) => {
      const link = `${SITE_URL}${encodeURI(articlePath(a))}`;
      return `<item>
  <title>${esc(a.title)}</title>
  <link>${link}</link>
  <guid isPermaLink="true">${link}</guid>
  ${a.published_at ? `<pubDate>${new Date(a.published_at).toUTCString()}</pubDate>` : ""}
  ${a.category ? `<category>${esc(a.category.name)}</category>` : ""}
  ${a.excerpt ? `<description>${esc(a.excerpt)}</description>` : ""}
  ${a.cover_image_url ? `<enclosure url="${esc(a.cover_image_url)}" type="image/jpeg" length="0" />` : ""}
</item>`;
    })
    .join("\n");

  const xml = `<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0">
<channel>
  <title>${esc(settings.site_name)}</title>
  <link>${SITE_URL}</link>
  <description>${esc(settings.tagline ?? "")}</description>
  <language>hi-IN</language>
${items}
</channel>
</rss>`;

  return new Response(xml, {
    headers: { "Content-Type": "application/rss+xml; charset=utf-8" },
  });
}
