import type { MetadataRoute } from "next";
import { getAuthors, getCategories, getPages, getSettings, getSitemapEntries, getTagCounts, getTags, getVideos, tagIndexable } from "@/lib/data";
import { SITE_URL } from "@/lib/supabase/env";
import { TRUST_PAGES } from "@/lib/trust-pages";
import { toIST } from "@/lib/schema";
import { articlePath, authorPath, categoryPath, topicPath, videoPath } from "@/lib/utils";

/** Keeps the latest timestamp per key. ISO strings compare correctly as text. */
function newest(map: Map<string, string>, key: string | null | undefined, at: string | null | undefined) {
  if (!key || !at) return;
  const cur = map.get(key);
  if (!cur || at > cur) map.set(key, at);
}

const lastMod = (at: string | null | undefined) => (at ? { lastModified: toIST(at) } : {});

/**
 * /sitemap.xml — regenerated automatically from the database (see also /news-sitemap.xml).
 *
 * Every URL carries <lastmod> = when its content last changed: an article's own
 * update time, and for listing pages (home, sections, topics, authors) the
 * newest update among the stories they list (an empty section: when it was
 * created). Static pages use their last save, or the last Site-settings save.
 */
export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const [articles, categories, authors, videos, tags, pages, settings, tagMeta] = await Promise.all([
    getSitemapEntries(),
    getCategories(),
    getAuthors(),
    getVideos(500),
    getTagCounts(),
    getPages(),
    getSettings(),
    getTags(),
  ]);
  const tagBySlug = new Map(tagMeta.map((t) => [t.slug, t]));
  const byId = new Map(categories.map((c) => [c.id, c]));
  const u = (path: string) => `${SITE_URL}${encodeURI(path)}`;

  // Newest story update overall, per section (a sub-category also counts for its parent), per tag, per author.
  let siteNewest: string | undefined;
  const byCategory = new Map<string, string>();
  const byTag = new Map<string, string>();
  const byAuthor = new Map<string, string>();
  for (const a of articles) {
    if (!siteNewest || a.updated_at > siteNewest) siteNewest = a.updated_at;
    newest(byCategory, a.category?.slug, a.updated_at);
    newest(byCategory, a.category?.parent?.slug, a.updated_at);
    for (const t of a.tags ?? []) newest(byTag, t, a.updated_at);
    newest(byAuthor, a.author_id, a.updated_at);
  }
  const videosNewest = videos.reduce<string | undefined>((m, v) => (!m || v.created_at > m ? v.created_at : m), undefined);

  // Static pages: last save in Admin → Pages. A built-in page never saved there is
  // generated from Site settings (name, address, officers), so it last changed when those were saved.
  const savedAt = new Map(pages.map((p) => [p.slug, p.updated_at]));
  const pageSlugs = new Set([...Object.keys(TRUST_PAGES), ...pages.map((p) => p.slug)]);

  return [
    { url: SITE_URL, ...lastMod(siteNewest), changeFrequency: "always", priority: 1 },
    { url: u("/latest"), ...lastMod(siteNewest), changeFrequency: "always", priority: 0.9 },
    { url: u("/trending"), ...lastMod(siteNewest), changeFrequency: "hourly", priority: 0.6 },
    { url: u("/video"), ...lastMod(videosNewest), changeFrequency: "daily", priority: 0.6 },
    ...categories.map((c) => {
      const parent = c.parent_id ? byId.get(c.parent_id) : null;
      return {
        url: u(categoryPath({ slug: c.slug, parent: parent ? { slug: parent.slug } : null })),
        ...lastMod(byCategory.get(c.slug) ?? c.created_at), // no stories yet: unchanged since created
        changeFrequency: "hourly" as const,
        priority: parent ? 0.7 : 0.8,
      };
    }),
    ...articles.map((a) => ({ url: u(articlePath(a)), lastModified: toIST(a.updated_at), priority: 0.7 })),
    ...tags
      .filter((t) => tagIndexable(tagBySlug.get(t.tag), t.count)) // only topic pages that are indexed
      .map((t) => ({ url: u(topicPath(t.tag)), ...lastMod(byTag.get(t.tag)), changeFrequency: "daily" as const, priority: 0.5 })),
    ...authors.map((a) => ({ url: u(authorPath(a.slug)), ...lastMod(byAuthor.get(a.id)), changeFrequency: "weekly" as const, priority: 0.4 })),
    ...videos.map((v) => ({ url: u(videoPath(v.slug)), lastModified: toIST(v.created_at), priority: 0.5 })),
    ...Array.from(pageSlugs).map((slug) => ({ url: u(`/${slug}`), ...lastMod(savedAt.get(slug) ?? settings.updated_at), changeFrequency: "monthly" as const, priority: 0.3 })),
  ];
}
