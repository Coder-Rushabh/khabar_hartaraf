import type { MetadataRoute } from "next";
import { getSettings } from "@/lib/data";
import { SITE_URL } from "@/lib/supabase/env";

/** robots.txt — controlled from Admin → Site settings. */
export default async function robots(): Promise<MetadataRoute.Robots> {
  const s = await getSettings();
  if (s.robots_block_all) {
    // Staging / not launched yet: keep everything out of search engines.
    return { rules: { userAgent: "*", disallow: "/" } };
  }
  const extraDisallow = (s.robots_extra ?? "")
    .split("\n")
    .map((l) => l.trim())
    .filter((l) => l.startsWith("/"));
  return {
    rules: {
      userAgent: "*",
      allow: "/",
      disallow: ["/admin", "/search", "/api/", ...extraDisallow],
      // Content Signals (https://contentsignals.org): appear in search and AI answers
      // (with links back), but don't use the stories to train AI models.
      other: { "Content-Signal": "search=yes, ai-input=yes, ai-train=no" },
    },
    sitemap: [`${SITE_URL}/sitemap.xml`, `${SITE_URL}/news-sitemap.xml`],
  };
}
