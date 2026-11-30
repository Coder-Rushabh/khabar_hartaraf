import { getRecentForNewsSitemap, getSettings } from "@/lib/data";
import { toIST } from "@/lib/schema";
import { SITE_URL } from "@/lib/supabase/env";
import { articlePath } from "@/lib/utils";

const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

/**
 * Google News sitemap: stories from the last 48 hours (max 1000), generated
 * automatically. Submit /news-sitemap.xml in Google Search Console.
 */
export async function GET() {
  const [items, settings] = await Promise.all([getRecentForNewsSitemap(48), getSettings()]);
  const urls = items
    .map(
      (a) => `  <url>
    <loc>${SITE_URL}${encodeURI(articlePath(a))}</loc>
    <news:news>
      <news:publication>
        <news:name>${esc(settings.site_name)}</news:name>
        <news:language>hi</news:language>
      </news:publication>
      <news:publication_date>${toIST(a.published_at)}</news:publication_date>
      <news:title>${esc(a.title)}</news:title>
    </news:news>
  </url>`,
    )
    .join("\n");

  const xml = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:news="http://www.google.com/schemas/sitemap-news/0.9">
${urls}
</urlset>`;
  return new Response(xml, {
    headers: { "Content-Type": "application/xml; charset=utf-8", "Cache-Control": "public, max-age=300, stale-while-revalidate=600" },
  });
}
