import type { MetadataRoute } from "next";
import { getAuthors, getCategories, getPages, getSitemapEntries, getTagCounts, getVideos } from "@/lib/data";
import { SITE_URL } from "@/lib/supabase/env";
import { TRUST_PAGES } from "@/lib/trust-pages";
import { toIST } from "@/lib/schema";
import { articlePath, authorPath, categoryPath, topicPath, videoPath } from "@/lib/utils";

/** /sitemap.xml — regenerated automatically from the database (see also /news-sitemap.xml). */
export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const [articles, categories, authors, videos, tags, pages] = await Promise.all([
    getSitemapEntries(),
    getCategories(),
    getAuthors(),
    getVideos(500),
    getTagCounts(),
    getPages(),
  ]);
  const byId = new Map(categories.map((c) => [c.id, c]));
  const pageSlugs = new Set([...Object.keys(TRUST_PAGES), ...pages.map((p) => p.slug)]);
  const u = (path: string) => `${SITE_URL}${encodeURI(path)}`;

  return [
    { url: SITE_URL, changeFrequency: "always", priority: 1 },
    { url: u("/latest"), changeFrequency: "always", priority: 0.9 },
    { url: u("/trending"), changeFrequency: "hourly", priority: 0.6 },
    { url: u("/video"), changeFrequency: "daily", priority: 0.6 },
    ...categories.map((c) => {
      const parent = c.parent_id ? byId.get(c.parent_id) : null;
      return {
        url: u(categoryPath({ slug: c.slug, parent: parent ? { slug: parent.slug } : null })),
        changeFrequency: "hourly" as const,
        priority: parent ? 0.7 : 0.8,
      };
    }),
    ...articles.map((a) => ({ url: u(articlePath(a)), lastModified: toIST(a.updated_at), priority: 0.7 })),
    ...tags.filter((t) => t.count >= 2).map((t) => ({ url: u(topicPath(t.tag)), changeFrequency: "daily" as const, priority: 0.5 })),
    ...authors.map((a) => ({ url: u(authorPath(a.slug)), changeFrequency: "weekly" as const, priority: 0.4 })),
    ...videos.map((v) => ({ url: u(videoPath(v.slug)), lastModified: toIST(v.created_at), priority: 0.5 })),
    ...Array.from(pageSlugs).map((slug) => ({ url: u(`/${slug}`), changeFrequency: "monthly" as const, priority: 0.3 })),
  ];
}
