import { SITE_URL } from "@/lib/supabase/env";

/**
 * Agentic Resource Discovery manifest (/.well-known/ard.json, ARD spec v0.91).
 * Lists the machine-readable resources AI agents can use: RSS, sitemaps, llms.txt.
 */
export function GET() {
  const host = new URL(SITE_URL).hostname.replace(/^www\./, "");
  const id = (ns: string, name: string) => `urn:air:${host}:${ns}:${name}`;

  return Response.json({
    specVersion: "0.91",
    entries: [
      {
        identifier: id("feed", "latest"),
        displayName: "Latest Hindi news (RSS)",
        description: "RSS 2.0 feed of the newest stories, updated as they are published.",
        type: "application/rss+xml",
        url: `${SITE_URL}/feed.xml`,
        representativeQueries: ["आज की ताज़ा हिंदी खबरें", "latest Hindi news headlines"],
      },
      {
        identifier: id("sitemap", "news"),
        displayName: "Google News sitemap",
        description: "Stories published in the last 48 hours.",
        type: "application/xml",
        url: `${SITE_URL}/news-sitemap.xml`,
        representativeQueries: ["Hindi news published today", "breaking news in Hindi"],
      },
      {
        identifier: id("docs", "llms-txt"),
        displayName: "Site summary for LLMs",
        description: "Markdown overview of the site's sections, feeds and policies.",
        type: "text/markdown",
        url: `${SITE_URL}/llms.txt`,
        representativeQueries: ["What sections does this news site have?", "Where is the editorial policy?"],
      },
    ],
  });
}
