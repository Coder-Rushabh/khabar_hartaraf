import { getCategories, getFlagged, getLatest, getSettings } from "@/lib/data";
import { SITE_DESCRIPTION } from "@/lib/seo";
import { SITE_URL } from "@/lib/supabase/env";
import { articlePath, categoryPath } from "@/lib/utils";

/**
 * Markdown version of the homepage. Served at /index.md, and at / when a client
 * sends `Accept: text/markdown` (src/proxy.ts rewrites it here). Agents get the
 * same stories as the HTML homepage at a fraction of the tokens.
 */
export async function GET() {
  const [settings, featured, latest, categories] = await Promise.all([getSettings(), getFlagged("is_featured", 6), getLatest(20), getCategories()]);
  const u = (p: string) => `${SITE_URL}${p}`;
  const seen = new Set<string>();
  const stories = [...featured, ...latest].filter((a) => (seen.has(a.id) ? false : (seen.add(a.id), true))).slice(0, 20);
  const oneLine = (s: string) => s.replace(/\s+/g, " ").trim();

  const lines = [
    `# ${settings.site_name}`,
    "",
    `> ${oneLine(settings.tagline || SITE_DESCRIPTION)}`,
    "",
    "## प्रमुख और ताज़ा खबरें / Top and latest stories",
    "",
    ...stories.map((a) => {
      const meta = [a.category?.name, a.published_at?.slice(0, 10)].filter(Boolean).join(" · ");
      return `- [${oneLine(a.title)}](${u(articlePath(a))})${meta ? ` (${meta})` : ""}${a.excerpt ? `: ${oneLine(a.excerpt)}` : ""}`;
    }),
    "",
    "## सेक्शन / Sections",
    "",
    `- [ताज़ा खबरें / Latest](${u("/latest")})`,
    `- [ट्रेंडिंग / Trending](${u("/trending")})`,
    `- [वीडियो / Video](${u("/video")})`,
    ...categories.filter((c) => !c.parent_id).map((c) => `- [${c.name}](${u(categoryPath(c.slug))})`),
    "",
    "## More",
    "",
    `- [llms.txt](${u("/llms.txt")}) · [RSS](${u("/feed.xml")}) · [Sitemap](${u("/sitemap.xml")})`,
    "",
  ];

  return new Response(lines.join("\n"), {
    headers: {
      "Content-Type": "text/markdown; charset=utf-8",
      "Content-Location": u("/index.md"),
      Vary: "Accept",
      Link: `<${u("/")}>; rel="canonical"`,
      "X-Robots-Tag": "noindex",
    },
  });
}
