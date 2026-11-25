import "server-only";
import { cacheLife, cacheTag } from "next/cache";
import { createPublicClient } from "./supabase/public";
import type { Article, ArticleCard, Category, SiteSettings, Video } from "./types";

/**
 * Public, cached reads. Every function is tagged "content" so the admin panel
 * can refresh the whole public site with a single updateTag("content").
 */

export const CONTENT_TAG = "content";

const CARD_FIELDS =
  "id,title,slug,excerpt,cover_image_url,published_at,views,category:news_categories(name,slug,color)";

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
};

type Filterable = {
  eq(column: string, value: string): Filterable;
  lte(column: string, value: string): Filterable;
};

/** Only live articles: published and not scheduled for the future. */
function published<T>(q: T): T {
  return (q as unknown as Filterable)
    .eq("status", "published")
    .lte("published_at", new Date().toISOString()) as unknown as T;
}

function asCards(rows: unknown): ArticleCard[] {
  return (rows as ArticleCard[] | null) ?? [];
}

export async function getSettings(): Promise<SiteSettings> {
  "use cache";
  cacheTag(CONTENT_TAG);
  cacheLife("hours");
  const db = createPublicClient();
  if (!db) return DEFAULT_SETTINGS;
  const { data } = await db.from("news_site_settings").select("*").eq("id", 1).maybeSingle();
  return { ...DEFAULT_SETTINGS, ...(data ?? {}) };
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

export async function getLatest(limit = 12, offset = 0): Promise<ArticleCard[]> {
  "use cache";
  cacheTag(CONTENT_TAG);
  cacheLife("minutes");
  const db = createPublicClient();
  if (!db) return [];
  const { data } = await published(db.from("news_articles").select(CARD_FIELDS))
    .order("published_at", { ascending: false })
    .range(offset, offset + limit - 1);
  return asCards(data);
}

type Flag = "is_featured" | "is_breaking" | "is_special";

export async function getFlagged(flag: Flag, limit = 6): Promise<ArticleCard[]> {
  "use cache";
  cacheTag(CONTENT_TAG);
  cacheLife("minutes");
  const db = createPublicClient();
  if (!db) return [];
  const { data } = await published(db.from("news_articles").select(CARD_FIELDS))
    .eq(flag, true)
    .order("published_at", { ascending: false })
    .limit(limit);
  return asCards(data);
}

export async function getMostViewed(limit = 6): Promise<ArticleCard[]> {
  "use cache";
  cacheTag(CONTENT_TAG);
  cacheLife("minutes");
  const db = createPublicClient();
  if (!db) return [];
  const since = new Date(Date.now() - 30 * 24 * 3600 * 1000).toISOString();
  const { data } = await published(db.from("news_articles").select(CARD_FIELDS))
    .gte("published_at", since)
    .order("views", { ascending: false })
    .limit(limit);
  return asCards(data);
}

export async function getCategoryWithArticles(
  slug: string,
  page = 1,
  perPage = 12,
): Promise<{ category: Category | null; articles: ArticleCard[]; total: number }> {
  "use cache";
  cacheTag(CONTENT_TAG);
  cacheLife("minutes");
  const db = createPublicClient();
  if (!db) return { category: null, articles: [], total: 0 };
  const { data: category } = await db.from("news_categories").select("*").eq("slug", slug).maybeSingle();
  if (!category) return { category: null, articles: [], total: 0 };
  const from = (page - 1) * perPage;
  const { data, count } = await published(
    db.from("news_articles").select(CARD_FIELDS, { count: "exact" }),
  )
    .eq("category_id", category.id)
    .order("published_at", { ascending: false })
    .range(from, from + perPage - 1);
  return { category: category as Category, articles: asCards(data), total: count ?? 0 };
}

export async function getHomeSections(perSection = 5) {
  "use cache";
  cacheTag(CONTENT_TAG);
  cacheLife("minutes");
  const categories = (await getCategories()).filter((c) => c.show_on_home);
  const db = createPublicClient();
  if (!db) return [];
  const sections = await Promise.all(
    categories.map(async (category) => {
      const { data } = await published(db.from("news_articles").select(CARD_FIELDS))
        .eq("category_id", category.id)
        .order("published_at", { ascending: false })
        .limit(perSection);
      return { category, articles: asCards(data) };
    }),
  );
  return sections.filter((s) => s.articles.length > 0);
}

export async function getArticleBySlug(slug: string): Promise<Article | null> {
  "use cache";
  cacheTag(CONTENT_TAG, `article:${slug}`);
  cacheLife("minutes");
  const db = createPublicClient();
  if (!db) return null;
  const { data } = await published(
    db.from("news_articles").select("*, category:news_categories(name,slug,color)"),
  )
    .eq("slug", slug)
    .maybeSingle();
  return (data as Article | null) ?? null;
}

export async function getRelated(categoryId: string | null, excludeId: string, limit = 4) {
  "use cache";
  cacheTag(CONTENT_TAG);
  cacheLife("minutes");
  const db = createPublicClient();
  if (!db || !categoryId) return [];
  const { data } = await published(db.from("news_articles").select(CARD_FIELDS))
    .eq("category_id", categoryId)
    .neq("id", excludeId)
    .order("published_at", { ascending: false })
    .limit(limit);
  return asCards(data);
}

export async function getByTag(tag: string, limit = 24) {
  "use cache";
  cacheTag(CONTENT_TAG);
  cacheLife("minutes");
  const db = createPublicClient();
  if (!db) return [];
  const { data } = await published(db.from("news_articles").select(CARD_FIELDS))
    .contains("tags", [tag])
    .order("published_at", { ascending: false })
    .limit(limit);
  return asCards(data);
}

export async function searchArticles(query: string, limit = 30) {
  "use cache";
  cacheTag(CONTENT_TAG);
  cacheLife("minutes");
  const db = createPublicClient();
  const q = query.trim().replace(/[%_,()]/g, " ").slice(0, 80);
  if (!db || !q) return [];
  const { data } = await published(db.from("news_articles").select(CARD_FIELDS))
    .or(`title.ilike.%${q}%,excerpt.ilike.%${q}%`)
    .order("published_at", { ascending: false })
    .limit(limit);
  return asCards(data);
}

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

export async function getSitemapEntries() {
  "use cache";
  cacheTag(CONTENT_TAG);
  cacheLife("hours");
  const db = createPublicClient();
  if (!db) return [];
  const { data } = await published(db.from("news_articles").select("slug,updated_at,category:news_categories(slug)"))
    .order("published_at", { ascending: false })
    .limit(5000);
  return (data as { slug: string; updated_at: string; category: { slug: string } | null }[] | null) ?? [];
}
