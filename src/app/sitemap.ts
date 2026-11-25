import type { MetadataRoute } from "next";
import { getCategories, getSitemapEntries } from "@/lib/data";
import { SITE_URL } from "@/lib/supabase/env";
import { articlePath, categoryPath } from "@/lib/utils";

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const [articles, categories] = await Promise.all([getSitemapEntries(), getCategories()]);
  return [
    { url: SITE_URL, changeFrequency: "always", priority: 1 },
    { url: `${SITE_URL}/videos`, changeFrequency: "daily", priority: 0.6 },
    ...categories.map((c) => ({
      url: `${SITE_URL}${categoryPath(c.slug)}`,
      changeFrequency: "hourly" as const,
      priority: 0.8,
    })),
    ...articles.map((a) => ({
      url: `${SITE_URL}${encodeURI(articlePath(a))}`,
      lastModified: a.updated_at,
      priority: 0.7,
    })),
  ];
}
