import { getCategories, getSettings } from "@/lib/data";
import { SITE_URL } from "@/lib/supabase/env";
import { categoryPath } from "@/lib/utils";

/**
 * /llms.txt: a Markdown summary of the site for AI agents and LLMs
 * (https://llmstxt.org). One H1, a short summary, then link lists.
 */
export async function GET() {
  const [settings, categories] = await Promise.all([getSettings(), getCategories()]);
  const u = (p: string) => `${SITE_URL}${p}`;
  const top = categories.filter((c) => !c.parent_id);

  const lines = [
    `# ${settings.site_name}`,
    "",
    `> ${settings.tagline || "देश, दुनिया, राजनीति, खेल, मनोरंजन और बिजनेस की ताज़ा हिंदी खबरें।"} Hindi-language news website (hi-IN).`,
    "",
    "Every article page carries NewsArticle structured data (JSON-LD) with headline, author, publish and update dates.",
    "",
    "## Sections",
    "",
    `- [होम / Home](${u("/")}): Top stories and breaking news`,
    `- [ताज़ा खबरें / Latest](${u("/latest")}): Newest stories first`,
    `- [ट्रेंडिंग / Trending](${u("/trending")}): Most-read stories`,
    `- [वीडियो / Video](${u("/video")})`,
    ...top.map((c) => `- [${c.name}](${u(categoryPath(c.slug))})${c.description ? `: ${c.description}` : ""}`),
    "",
    "## Feeds and sitemaps",
    "",
    `- [RSS feed](${u("/feed.xml")}): Latest stories`,
    `- [Sitemap](${u("/sitemap.xml")})`,
    `- [Google News sitemap](${u("/news-sitemap.xml")}): Stories from the last 48 hours`,
    "",
    "## About",
    "",
    `- [हमारे बारे में / About](${u("/about")})`,
    `- [संपादकीय नीति / Editorial policy](${u("/editorial-policy")})`,
    `- [फैक्ट-चेक नीति / Fact-checking policy](${u("/fact-checking-policy")})`,
    `- [सुधार / Corrections](${u("/corrections")})`,
    `- [संपर्क / Contact](${u("/contact")})`,
    "",
    "## Optional",
    "",
    `- [नियम और शर्तें / Terms](${u("/terms")})`,
    `- [प्राइवेसी पॉलिसी / Privacy policy](${u("/privacy-policy")})`,
    "",
  ];

  return new Response(lines.join("\n"), {
    headers: { "Content-Type": "text/markdown; charset=utf-8" },
  });
}
