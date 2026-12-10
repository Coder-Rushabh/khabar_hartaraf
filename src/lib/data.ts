import "server-only";
import { cacheLife, cacheTag } from "next/cache";
import { createPublicClient } from "./supabase/public";
import { articlePath, currentYearIST, formatCopyright } from "./utils";
import type { AdSlotRow, Article, BreakingItem, ArticleCard, ArticleNote, Author, Category, MenuItem, SiteSettings, StaticPage, Tag, Video } from "./types";

/**
 * Public, cached reads. Every function is tagged "content" so the admin panel
 * can refresh the whole public site with a single updateTag("content").
 *
 * Fast-moving lists use the "news" profile (next.config.ts): refreshed at most
 * every 15 minutes. Publishing/editing refreshes them at once via updateTag, so
 * the timer only matters for scheduled stories, view counts and ticker expiry.
 * Don't go back to "minutes": every expiry re-renders the pages that use the
 * data, and with crawlers hitting every URL that was most of the Vercel usage.
 */

export const CONTENT_TAG = "content";

/** Category embed incl. its parent (sub-category articles live under the parent's URL). */
const CATEGORY_EMBED = "category:news_categories(name,slug,color,parent:parent_id(name,slug))";
const CARD_FIELDS = `id,title,slug,article_no,excerpt,cover_image_url,published_at,views,${CATEGORY_EMBED}`;

const DEFAULT_SETTINGS: SiteSettings = {
  site_name: "खबर हरतरफ",
  tagline: "हर खबर, हर तरफ से",
  about: null,
  contact_email: null,
  facebook_url: null,
  instagram_url: null,
  twitter_url: null,
  youtube_url: null,
  whatsapp_url: null,
  telegram_url: null,
  show_breaking: true,
  robots_block_all: false,
  robots_extra: null,
  ga_measurement_id: null,
  head_code: null,
  org_legal_name: null,
  org_address: null,
  org_phone: null,
  org_founded: null,
  grievance_officer: null,
  grievance_email: null,
  registration_details: null,
  copyright_text: null,
};

type Filterable = {
  in(column: string, values: string[]): Filterable;
  lte(column: string, value: string): Filterable;
};

/** Only live stories: published, or scheduled whose time has come. */
function published<T>(q: T): T {
  return (q as unknown as Filterable)
    .in("status", ["published", "scheduled"])
    .lte("published_at", new Date().toISOString()) as unknown as T;
}

function asCards(rows: unknown): ArticleCard[] {
  return (rows as ArticleCard[] | null) ?? [];
}

/**
 * Attach blurred cover previews (news_image_placeholders) in one query. Runs
 * inside each cached read, so it is cached with it. If the table doesn't exist
 * yet, cards simply have no preview.
 */
async function withBlur<T extends { cover_image_url: string | null; cover_blur?: string | null; cover_avif?: string | null }>(
  items: T[],
): Promise<T[]> {
  const urls = [...new Set(items.map((a) => a.cover_image_url).filter((u): u is string => !!u))];
  const db = urls.length ? createPublicClient() : null;
  if (!db) return items;
  // Blurred previews and stored AVIF copies (each table may not exist yet).
  const [blur, avif] = await Promise.all([
    db.from("news_image_placeholders").select("url,data_url").in("url", urls),
    getImageVariants(urls),
  ]);
  const rows = (blur.error ? null : blur.data) as { url: string; data_url: string }[] | null;
  const blurs = new Map((rows ?? []).map((r) => [r.url, r.data_url]));
  return items.map((a) => {
    const u = a.cover_image_url;
    if (!u || (!blurs.has(u) && !avif[u])) return a;
    return { ...a, ...(blurs.has(u) ? { cover_blur: blurs.get(u) } : {}), ...(avif[u] ? { cover_avif: avif[u] } : {}) };
  });
}

/**
 * Stored AVIF copies (Admin → Media library → AVIF converter) for these image
 * URLs, as srcset strings keyed by the original URL. Empty if none / the table
 * doesn't exist yet.
 */
export async function getImageVariants(urls: string[]): Promise<Record<string, string>> {
  "use cache";
  cacheTag(CONTENT_TAG);
  cacheLife("news");
  const map: Record<string, string> = {};
  const db = urls.length ? createPublicClient() : null;
  if (!db) return map;
  const { data, error } = await db.from("news_image_variants").select("url,avif").in("url", urls.slice(0, 200));
  if (error) return map;
  for (const r of (data as { url: string; avif: { w: number; url: string }[] }[] | null) ?? []) {
    const srcset = (r.avif ?? []).map((c) => `${c.url} ${c.w}w`).join(", ");
    if (srcset) map[r.url] = srcset;
  }
  return map;
}

const cards = (rows: unknown) => withBlur(asCards(rows));

export type Paged<T> = { items: T[]; total: number; page: number; pages: number };
const paged = <T,>(items: T[], total: number, page: number, perPage: number): Paged<T> => ({
  items,
  total,
  page,
  pages: Math.max(1, Math.ceil(total / perPage)),
});

// ---------------------------------------------------------------- site

export async function getSettings(): Promise<SiteSettings> {
  "use cache";
  cacheTag(CONTENT_TAG);
  cacheLife("hours");
  const db = createPublicClient();
  if (!db) return DEFAULT_SETTINGS;
  const { data } = await db.from("news_site_settings").select("*").eq("id", 1).maybeSingle();
  return { ...DEFAULT_SETTINGS, ...(data ?? {}) };
}

/**
 * Footer copyright line with placeholders filled in. The current year is read
 * inside the cache, so it rolls over within an hour of New Year (IST).
 */
export async function getCopyrightText(): Promise<string> {
  "use cache";
  cacheTag(CONTENT_TAG);
  cacheLife("hours");
  const s = await getSettings();
  return formatCopyright(s.copyright_text, { siteName: s.site_name, founded: s.org_founded, year: currentYearIST() });
}

export async function getCategories(): Promise<Category[]> {
  "use cache";
  cacheTag(CONTENT_TAG);
  cacheLife("hours");
  const db = createPublicClient();
  if (!db) return [];
  const { data } = await db.from("news_categories").select("*").order("sort_order");
  return (data as Category[] | null) ?? [];
}

export async function getRedirect(path: string): Promise<string | null> {
  "use cache";
  cacheTag(CONTENT_TAG);
  cacheLife("hours");
  const db = createPublicClient();
  if (!db) return null;
  const { data } = await db.from("news_redirects").select("to_path").eq("from_path", path).maybeSingle();
  return (data?.to_path as string | undefined) ?? null;
}

// ---------------------------------------------------------------- lists

export async function getLatest(limit = 12, offset = 0): Promise<ArticleCard[]> {
  "use cache";
  cacheTag(CONTENT_TAG);
  cacheLife("news");
  const db = createPublicClient();
  if (!db) return [];
  const { data } = await published(db.from("news_articles").select(CARD_FIELDS))
    .order("published_at", { ascending: false })
    .range(offset, offset + limit - 1);
  return cards(data);
}

export async function getLatestPage(page = 1, perPage = 20): Promise<Paged<ArticleCard>> {
  "use cache";
  cacheTag(CONTENT_TAG);
  cacheLife("news");
  const db = createPublicClient();
  if (!db) return paged([], 0, page, perPage);
  const from = (page - 1) * perPage;
  const { data, count } = await published(db.from("news_articles").select(CARD_FIELDS, { count: "exact" }))
    .order("published_at", { ascending: false })
    .range(from, from + perPage - 1);
  return paged(await cards(data), count ?? 0, page, perPage);
}

type Flag = "is_lead" | "is_featured" | "is_breaking" | "is_special";

/** Stories ticked "Breaking news strip" stay on the strip this long after publishing. */
export const BREAKING_STORY_MS = 24 * 60 * 60 * 1000;

export async function getFlagged(flag: Flag, limit = 6): Promise<ArticleCard[]> {
  "use cache";
  cacheTag(CONTENT_TAG);
  cacheLife("news");
  const db = createPublicClient();
  if (!db) return [];
  let q = published(db.from("news_articles").select(CARD_FIELDS)).eq(flag, true);
  // Homepage top stories follow the order set in Admin → Homepage.
  if (flag === "is_featured") q = q.order("featured_rank", { ascending: true, nullsFirst: false });
  // A story is "breaking" only for its first day; the tick needn't be removed by hand.
  if (flag === "is_breaking") q = q.gte("published_at", new Date(Date.now() - BREAKING_STORY_MS).toISOString());
  const { data } = await q.order("published_at", { ascending: false }).limit(limit);
  return cards(data);
}

export type TickerItem = { key: string; text: string; href: string | null };

/**
 * The homepage breaking-news ticker: headlines from Admin → Homepage (in their
 * order, skipping hidden / expired ones), then stories marked "Breaking news
 * strip" in their first 24 hours. Cached for minutes so expired headlines drop off on their own.
 */
export async function getBreakingTicker(): Promise<TickerItem[]> {
  "use cache";
  cacheTag(CONTENT_TAG);
  cacheLife("news");
  const db = createPublicClient();
  const [manual, stories] = await Promise.all([
    db
      ? db
          .from("news_breaking_items")
          .select("id,text,url,expires_at")
          .eq("is_active", true)
          .or(`expires_at.is.null,expires_at.gt.${new Date().toISOString()}`)
          .order("sort_order")
          .order("created_at", { ascending: false })
          .limit(20)
      : null,
    getFlagged("is_breaking", 8),
  ]);
  // Table missing (migration not run yet) → just the flagged stories.
  const rows = (manual?.data as Pick<BreakingItem, "id" | "text" | "url">[] | null) ?? [];
  return [
    ...rows.map((r) => ({ key: r.id, text: r.text, href: r.url })),
    ...stories.map((a) => ({ key: a.id, text: a.title, href: articlePath(a) })),
  ];
}

/** Most read in the last `days` days (trending). */
export async function getMostViewed(limit = 6, days = 7): Promise<ArticleCard[]> {
  "use cache";
  cacheTag(CONTENT_TAG);
  cacheLife("news");
  const db = createPublicClient();
  if (!db) return [];
  const since = new Date(Date.now() - days * 24 * 3600 * 1000).toISOString();
  const { data } = await published(db.from("news_articles").select(CARD_FIELDS))
    .gte("published_at", since)
    .order("views", { ascending: false })
    .limit(limit);
  const items = await cards(data);
  // Quiet week? Fall back to all-time most read so the list is never empty.
  if (items.length >= Math.min(limit, 3) || days >= 3650) return items;
  return getMostViewed(limit, 3650);
}

// ---------------------------------------------------------------- categories

export type CategoryPage = {
  category: (Category & { parent: { name: string; slug: string } | null }) | null;
  children: Category[];
  articles: Paged<ArticleCard>;
};

/** A category (or sub-category) page; a parent's list includes its sub-categories' stories. */
export async function getCategoryPage(slug: string, page = 1, perPage = 12): Promise<CategoryPage> {
  "use cache";
  cacheTag(CONTENT_TAG);
  cacheLife("news");
  const empty: CategoryPage = { category: null, children: [], articles: paged([], 0, page, perPage) };
  const db = createPublicClient();
  if (!db) return empty;
  const { data: category } = await db
    .from("news_categories")
    .select("*, parent:parent_id(name,slug)")
    .eq("slug", slug)
    .maybeSingle();
  if (!category) return empty;

  const all = await getCategories();
  const children = all.filter((c) => c.parent_id === category.id);
  const ids = [category.id, ...children.map((c) => c.id)];

  const from = (page - 1) * perPage;
  const { data, count } = await published(db.from("news_articles").select(CARD_FIELDS, { count: "exact" }))
    .in("category_id", ids)
    .order("is_pinned", { ascending: false }) // pinned stories first
    .order("published_at", { ascending: false })
    .range(from, from + perPage - 1);
  return {
    category: category as CategoryPage["category"],
    children,
    articles: paged(await cards(data), count ?? 0, page, perPage),
  };
}

export async function getHomeSections(perSection = 5) {
  "use cache";
  cacheTag(CONTENT_TAG);
  cacheLife("news");
  const all = await getCategories();
  const top = all
    .filter((c) => c.show_on_home && !c.parent_id)
    .sort((a, b) => (a.home_sort ?? 0) - (b.home_sort ?? 0));
  const db = createPublicClient();
  if (!db) return [];
  const sections = await Promise.all(
    top.map(async (category) => {
      const ids = [category.id, ...all.filter((c) => c.parent_id === category.id).map((c) => c.id)];
      const { data } = await published(db.from("news_articles").select(CARD_FIELDS))
        .in("category_id", ids)
        .order("published_at", { ascending: false })
        .limit(perSection);
      return { category, articles: await cards(data) };
    }),
  );
  return sections.filter((s) => s.articles.length > 0);
}

// ---------------------------------------------------------------- articles

export async function getArticleBySlug(slug: string): Promise<Article | null> {
  "use cache";
  cacheTag(CONTENT_TAG, `article:${slug}`);
  cacheLife("news");
  const db = createPublicClient();
  if (!db) return null;
  const { data } = await published(db.from("news_articles").select(`*, ${CATEGORY_EMBED}`))
    .eq("slug", slug)
    .maybeSingle();
  return data ? (await withBlur([data as Article]))[0] : null;
}

/** Tags that say nothing about the story and must not drive "related". */
const IGNORED_TAGS = new Set(["demo"]);

/** A live story by its permanent public number (the /<slug>/<number> URL). */
export async function getArticleByNumber(no: number): Promise<Article | null> {
  "use cache";
  cacheTag(CONTENT_TAG, `article-no:${no}`);
  cacheLife("news");
  const db = createPublicClient();
  if (!db || !Number.isSafeInteger(no) || no < 1) return null;
  const { data } = await published(db.from("news_articles").select(`*, ${CATEGORY_EMBED}`))
    .eq("article_no", no)
    .maybeSingle();
  return data ? (await withBlur([data as Article]))[0] : null;
}

/**
 * "संबंधित खबरें": different stories by tag AND by category, never repeats.
 *
 *  - By tag: stories sharing the most tags with this one (newer first on ties).
 *    Tags that only repeat a category name ("politics") don't count.
 *  - By category: the newest stories from the same category, then the rest of
 *    its section (parent and sibling/child categories).
 *
 * The two lists alternate (tag, category, tag, …) so neither crowds out the
 * other; if one runs short the other fills the gap. The article itself and
 * anything in `excludeIds` (the other blocks on the page) are never returned.
 */
export async function getRelated(
  article: { id: string; category_id: string | null; tags: string[] },
  limit = 6,
  excludeIds: string[] = [],
): Promise<ArticleCard[]> {
  "use cache";
  cacheTag(CONTENT_TAG);
  cacheLife("news");
  const db = createPublicClient();
  if (!db) return [];

  const categories = await getCategories();
  const categorySlugs = new Set(categories.map((c) => c.slug));
  const tags = [
    ...new Set(article.tags.map((t) => t.trim()).filter((t) => t && !IGNORED_TAGS.has(t) && !categorySlugs.has(t))),
  ];
  const exclude = new Set([article.id, ...excludeIds]);
  const fields = `${CARD_FIELDS},tags,category_id`;
  type Row = ArticleCard & { tags: string[] | null; category_id: string | null };

  // The section: the top-level category and all of its sub-categories.
  const own = categories.find((c) => c.id === article.category_id);
  const topId = own ? (own.parent_id ?? own.id) : null;
  const sectionIds = topId
    ? categories.filter((c) => c.id !== article.category_id && (c.id === topId || c.parent_id === topId)).map((c) => c.id)
    : [];

  const pool = limit + exclude.size + 24;
  const base = () => published(db.from("news_articles").select(fields)).neq("id", article.id);
  const [byTag, byCategory, bySection] = await Promise.all([
    tags.length
      ? base().overlaps("tags", tags).order("published_at", { ascending: false }).limit(pool)
      : Promise.resolve({ data: [] }),
    article.category_id
      ? base().eq("category_id", article.category_id).order("published_at", { ascending: false }).limit(pool)
      : Promise.resolve({ data: [] }),
    sectionIds.length
      ? base().in("category_id", sectionIds).order("published_at", { ascending: false }).limit(pool)
      : Promise.resolve({ data: [] }),
  ]);

  const tagSet = new Set(tags);
  const shared = (r: Row) => (r.tags ?? []).filter((t) => tagSet.has(t)).length;
  const tagList = ((byTag.data ?? []) as unknown as Row[])
    .filter((r) => shared(r) > 0)
    .sort((a, b) => shared(b) - shared(a) || (b.published_at ?? "").localeCompare(a.published_at ?? ""));
  const categoryList = [...((byCategory.data ?? []) as unknown as Row[]), ...((bySection.data ?? []) as unknown as Row[])];

  const picked: Row[] = [];
  const seen = new Set(exclude);
  const queues = [tagList, categoryList];
  const next = (q: Row[]) => {
    while (q.length) {
      const r = q.shift()!;
      if (!seen.has(r.id)) return r;
    }
    return null;
  };
  for (let turn = 0; picked.length < limit && queues.some((q) => q.length); turn++) {
    const r = next(queues[turn % 2]) ?? next(queues[(turn + 1) % 2]);
    if (!r) break;
    seen.add(r.id);
    picked.push(r);
  }

  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  return withBlur(picked.map(({ tags: _t, category_id: _c, ...card }) => card));
}

/**
 * "यह भी पढ़ें": the newest live stories from the same category, never the
 * current one or any id in `excludeIds`. If the category is too small, it is
 * topped up from the same section (parent + sibling categories), then from the
 * newest stories site-wide, so every article gets `limit` suggestions.
 */
export async function getAlsoRead(
  article: { id: string; category_id: string | null },
  limit = 3,
  excludeIds: string[] = [],
): Promise<ArticleCard[]> {
  "use cache";
  cacheTag(CONTENT_TAG);
  cacheLife("news");
  const db = createPublicClient();
  if (!db) return [];

  const exclude = new Set([article.id, ...excludeIds]);
  const picked = new Map<string, ArticleCard>();
  const take = (rows: unknown) => {
    for (const r of asCards(rows)) {
      if (picked.size >= limit) break;
      if (!exclude.has(r.id)) picked.set(r.id, r);
    }
  };
  const newest = (categoryIds: string[] | null) => {
    let q = published(db.from("news_articles").select(CARD_FIELDS)).neq("id", article.id);
    if (categoryIds) q = q.in("category_id", categoryIds);
    return q.order("published_at", { ascending: false }).limit(limit + exclude.size + picked.size);
  };

  if (article.category_id) take((await newest([article.category_id])).data);

  if (picked.size < limit && article.category_id) {
    const categories = await getCategories();
    const parentId = categories.find((c) => c.id === article.category_id)?.parent_id ?? article.category_id;
    const sectionIds = categories
      .filter((c) => c.id !== article.category_id && (c.id === parentId || c.parent_id === parentId))
      .map((c) => c.id);
    if (sectionIds.length) take((await newest(sectionIds)).data);
  }

  if (picked.size < limit) take((await newest(null)).data);

  return withBlur([...picked.values()]);
}

/** The story published just before this one ("Read next"). */
export async function getReadNext(publishedAt: string | null, excludeId: string): Promise<ArticleCard | null> {
  "use cache";
  cacheTag(CONTENT_TAG);
  cacheLife("news");
  const db = createPublicClient();
  if (!db || !publishedAt) return null;
  const { data } = await published(db.from("news_articles").select(CARD_FIELDS))
    .lt("published_at", publishedAt)
    .neq("id", excludeId)
    .order("published_at", { ascending: false })
    .limit(1);
  return (await cards(data))[0] ?? null;
}

export async function getByTag(tag: string, page = 1, perPage = 20): Promise<Paged<ArticleCard>> {
  "use cache";
  cacheTag(CONTENT_TAG);
  cacheLife("news");
  const db = createPublicClient();
  if (!db) return paged([], 0, page, perPage);
  const from = (page - 1) * perPage;
  const { data, count } = await published(db.from("news_articles").select(CARD_FIELDS, { count: "exact" }))
    .contains("tags", [tag])
    .order("published_at", { ascending: false })
    .range(from, from + perPage - 1);
  return paged(await cards(data), count ?? 0, page, perPage);
}

export type SearchFilters = { category?: string; range?: "day" | "week" | "month" | "year" };

export async function searchArticles(query: string, filters: SearchFilters = {}, limit = 30) {
  "use cache";
  cacheTag(CONTENT_TAG);
  cacheLife("news");
  const db = createPublicClient();
  // Strip PostgREST filter syntax (, ( ) " \ :) and LIKE wildcards before building the .or() filter.
  const q = query.trim().replace(/[%_,()*"\\:]/g, " ").slice(0, 80);
  if (!db || !q) return [];
  let req = published(db.from("news_articles").select(CARD_FIELDS)).or(
    `title.ilike.%${q}%,excerpt.ilike.%${q}%`,
  );
  if (filters.category) {
    const all = await getCategories();
    const cat = all.find((c) => c.slug === filters.category);
    if (cat) req = req.in("category_id", [cat.id, ...all.filter((c) => c.parent_id === cat.id).map((c) => c.id)]);
  }
  if (filters.range) {
    const days = { day: 1, week: 7, month: 31, year: 366 }[filters.range];
    req = req.gte("published_at", new Date(Date.now() - days * 86400000).toISOString());
  }
  const { data } = await req.order("published_at", { ascending: false }).limit(limit);
  return cards(data);
}

/** Lightweight headline suggestions for the search box. */
export async function suggestHeadlines(query: string, limit = 6) {
  "use cache";
  cacheTag(CONTENT_TAG);
  cacheLife("news");
  const db = createPublicClient();
  const q = query.trim().replace(/[%_,()*"\\:]/g, " ").slice(0, 60);
  if (!db || q.length < 2) return [];
  const { data } = await published(db.from("news_articles").select(`title,slug,article_no,${CATEGORY_EMBED}`))
    .ilike("title", `%${q}%`)
    .order("published_at", { ascending: false })
    .limit(limit);
  return (data as Pick<ArticleCard, "title" | "slug" | "article_no" | "category">[] | null) ?? [];
}

// ---------------------------------------------------------------- authors

export async function getAuthorBySlug(slug: string): Promise<Author | null> {
  "use cache";
  cacheTag(CONTENT_TAG);
  cacheLife("hours");
  const db = createPublicClient();
  if (!db) return null;
  const { data } = await db.from("news_authors").select("*").eq("slug", slug).maybeSingle();
  return (data as Author | null) ?? null;
}

export async function getAuthorById(id: string | null): Promise<Author | null> {
  "use cache";
  cacheTag(CONTENT_TAG);
  cacheLife("hours");
  const db = createPublicClient();
  if (!db || !id) return null;
  const { data } = await db.from("news_authors").select("*").eq("id", id).maybeSingle();
  return (data as Author | null) ?? null;
}

export async function getArticlesByAuthor(authorId: string, page = 1, perPage = 20): Promise<Paged<ArticleCard>> {
  "use cache";
  cacheTag(CONTENT_TAG);
  cacheLife("news");
  const db = createPublicClient();
  if (!db) return paged([], 0, page, perPage);
  const from = (page - 1) * perPage;
  const { data, count } = await published(db.from("news_articles").select(CARD_FIELDS, { count: "exact" }))
    .eq("author_id", authorId)
    .order("published_at", { ascending: false })
    .range(from, from + perPage - 1);
  return paged(await cards(data), count ?? 0, page, perPage);
}

export async function getAuthors(): Promise<Author[]> {
  "use cache";
  cacheTag(CONTENT_TAG);
  cacheLife("hours");
  const db = createPublicClient();
  if (!db) return [];
  const { data } = await db.from("news_authors").select("*").order("full_name");
  return (data as Author[] | null) ?? [];
}

// ---------------------------------------------------------------- videos

export async function getVideos(limit = 12): Promise<Video[]> {
  "use cache";
  cacheTag(CONTENT_TAG);
  cacheLife("hours");
  const db = createPublicClient();
  if (!db) return [];
  const { data } = await db
    .from("news_videos")
    .select("*")
    .eq("is_published", true)
    .order("sort_order")
    .order("created_at", { ascending: false })
    .limit(limit);
  return (data as Video[] | null) ?? [];
}

export async function getVideoBySlug(slug: string): Promise<Video | null> {
  "use cache";
  cacheTag(CONTENT_TAG);
  cacheLife("hours");
  const db = createPublicClient();
  if (!db) return null;
  const { data } = await db.from("news_videos").select("*").eq("slug", slug).eq("is_published", true).maybeSingle();
  return (data as Video | null) ?? null;
}

// ---------------------------------------------------------------- sitemap

export async function getSitemapEntries() {
  "use cache";
  cacheTag(CONTENT_TAG);
  cacheLife("hours");
  const db = createPublicClient();
  if (!db) return [];
  const { data } = await published(
    db.from("news_articles").select("slug,article_no,updated_at,author_id,tags,category:news_categories(slug,parent:parent_id(slug))"),
  )
    .order("published_at", { ascending: false })
    .limit(5000);
  return (
    (data as
      | {
          slug: string;
          article_no: number | null;
          updated_at: string;
          author_id: string | null;
          tags: string[] | null;
          category: { slug: string; parent: { slug: string } | null } | null;
        }[]
      | null) ?? []
  );
}

// ---------------------------------------------------------------- notes, pages, menus, ads

export async function getArticleNotes(articleId: string): Promise<ArticleNote[]> {
  "use cache";
  cacheTag(CONTENT_TAG);
  cacheLife("news");
  const db = createPublicClient();
  if (!db) return [];
  const { data } = await db
    .from("news_article_notes")
    .select("id,kind,body,created_at")
    .eq("article_id", articleId)
    .order("created_at", { ascending: false });
  return (data as ArticleNote[] | null) ?? [];
}

export async function getPage(slug: string): Promise<StaticPage | null> {
  "use cache";
  cacheTag(CONTENT_TAG);
  cacheLife("hours");
  const db = createPublicClient();
  if (!db) return null;
  const { data } = await db.from("news_pages").select("*").eq("slug", slug).eq("is_published", true).maybeSingle();
  return (data as StaticPage | null) ?? null;
}

export async function getPages(): Promise<StaticPage[]> {
  "use cache";
  cacheTag(CONTENT_TAG);
  cacheLife("hours");
  const db = createPublicClient();
  if (!db) return [];
  const { data } = await db.from("news_pages").select("*").eq("is_published", true).order("title");
  return (data as StaticPage[] | null) ?? [];
}

export async function getMenu(menu: "header" | "footer"): Promise<MenuItem[]> {
  "use cache";
  cacheTag(CONTENT_TAG);
  cacheLife("hours");
  const db = createPublicClient();
  if (!db) return [];
  const { data } = await db.from("news_menu_items").select("*").eq("menu", menu).order("sort_order");
  return (data as MenuItem[] | null) ?? [];
}

export async function getAdSlots(): Promise<Record<string, AdSlotRow>> {
  "use cache";
  cacheTag(CONTENT_TAG);
  cacheLife("hours");
  const db = createPublicClient();
  if (!db) return {};
  const { data } = await db.from("news_ad_slots").select("key,name,size_hint,code,is_active");
  return Object.fromEntries(((data as AdSlotRow[] | null) ?? []).map((r) => [r.key, r]));
}

// ---------------------------------------------------------------- feeds & sitemaps

/** Stories published in the last `hours` hours (Google News sitemap: 48h, max 1000). */
export async function getRecentForNewsSitemap(hours = 48) {
  "use cache";
  cacheTag(CONTENT_TAG);
  cacheLife("news");
  const db = createPublicClient();
  if (!db) return [];
  const since = new Date(Date.now() - hours * 3600_000).toISOString();
  const { data } = await published(
    db.from("news_articles").select(`title,slug,article_no,published_at,tags,${CATEGORY_EMBED}`),
  )
    .gte("published_at", since)
    .order("published_at", { ascending: false })
    .limit(1000);
  return (data as (Pick<ArticleCard, "title" | "slug" | "article_no" | "published_at" | "category"> & { tags: string[] })[] | null) ?? [];
}

/** Stories for an RSS feed: whole site, or one section (incl. its sub-categories). */
export async function getFeedItems(sectionSlug?: string, limit = 50) {
  "use cache";
  cacheTag(CONTENT_TAG);
  cacheLife("news");
  const db = createPublicClient();
  if (!db) return { category: null as Category | null, items: [] as (ArticleCard & { author_name: string | null; updated_at: string })[] };
  let category: Category | null = null;
  let q = published(db.from("news_articles").select(`${CARD_FIELDS},author_name,updated_at`));
  if (sectionSlug) {
    const all = await getCategories();
    category = all.find((c) => c.slug === sectionSlug && !c.parent_id) ?? null;
    if (!category) return { category: null, items: [] };
    q = q.in("category_id", [category.id, ...all.filter((c) => c.parent_id === category!.id).map((c) => c.id)]);
  }
  const { data } = await q.order("published_at", { ascending: false }).limit(limit);
  return { category, items: (data as (ArticleCard & { author_name: string | null; updated_at: string })[] | null) ?? [] };
}

/** Tags in use (for topic pages in the sitemap and the admin tag manager). */
/** A topic page with fewer stories than this is thin: kept out of Google unless an editor forces "index". */
export const TAG_INDEX_MIN = 3;

/** Whether a topic page should be indexed, from its tag's setting and story count. */
export function tagIndexable(tag: Pick<Tag, "index_mode"> | null | undefined, count: number) {
  if (tag?.index_mode === "noindex") return false;
  if (tag?.index_mode === "index") return count > 0;
  return count >= TAG_INDEX_MIN;
}

/** Every website tag (name, slug, SEO). Empty until the tags migration has run. */
export async function getTags(): Promise<Tag[]> {
  "use cache";
  cacheTag(CONTENT_TAG);
  cacheLife("hours");
  const db = createPublicClient();
  if (!db) return [];
  const { data, error } = await db.from("news_tags").select("*").order("name").limit(10000);
  if (error) return [];
  return (data as Tag[] | null) ?? [];
}

export async function getTag(slug: string): Promise<Tag | null> {
  return (await getTags()).find((t) => t.slug === slug) ?? null;
}

/** Display name of a tag slug: the editor-given name, else the slug in words. */
export function tagLabel(slug: string, tags: Pick<Tag, "slug" | "name">[]) {
  return tags.find((t) => t.slug === slug)?.name ?? slug.replace(/-/g, " ");
}

export async function getTagCounts(): Promise<{ tag: string; count: number }[]> {
  "use cache";
  cacheTag(CONTENT_TAG);
  cacheLife("hours");
  const db = createPublicClient();
  if (!db) return [];
  const { data } = await published(db.from("news_articles").select("tags")).limit(5000);
  const counts = new Map<string, number>();
  for (const r of (data as { tags: string[] }[] | null) ?? []) for (const t of r.tags) if (t !== "demo") counts.set(t, (counts.get(t) ?? 0) + 1);
  return Array.from(counts, ([tag, count]) => ({ tag, count })).sort((a, b) => b.count - a.count);
}
