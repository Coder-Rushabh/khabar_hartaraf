import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import Parser from "rss-parser";
import type { FeedSource } from "@/lib/types";

/** Newest items kept per feed on each fetch. */
const PER_FEED = 25;
/** Ignore items older than this (feeds sometimes resurface old stories). */
const MAX_AGE_MS = 3 * 24 * 60 * 60 * 1000;

type MediaNode = { $?: { url?: string; medium?: string; type?: string } };
type RawItem = Parser.Item & {
  "media:content"?: MediaNode | MediaNode[];
  "media:thumbnail"?: MediaNode | MediaNode[];
  "content:encoded"?: string;
  description?: string;
  id?: string;
};

const parser: Parser<object, RawItem> = new Parser({
  timeout: 15_000,
  customFields: {
    item: [
      ["media:content", "media:content", { keepArray: true }],
      ["media:thumbnail", "media:thumbnail", { keepArray: true }],
      "content:encoded",
      "description",
    ],
  },
});

function stripHtml(html: string) {
  return html
    .replace(/<script[\s\S]*?<\/script>|<style[\s\S]*?<\/style>/gi, " ")
    .replace(/<[^>]+>/g, " ")
    .replace(/&nbsp;/g, " ")
    .replace(/&amp;/g, "&")
    .replace(/&quot;/g, '"')
    .replace(/&#39;|&apos;/g, "'")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/\s+/g, " ")
    .trim();
}

function firstMedia(node: MediaNode | MediaNode[] | undefined) {
  const list = Array.isArray(node) ? node : node ? [node] : [];
  return list.find((m) => m.$?.url && (!m.$.medium || m.$.medium === "image"))?.$?.url;
}

function imageOf(item: RawItem) {
  if (item.enclosure?.url && (!item.enclosure.type || item.enclosure.type.startsWith("image"))) return item.enclosure.url;
  const media = firstMedia(item["media:content"]) ?? firstMedia(item["media:thumbnail"]);
  if (media) return media;
  const html = item["content:encoded"] ?? item.content ?? item.description ?? "";
  return html.match(/<img[^>]+src=["']([^"']+)["']/i)?.[1];
}

function isHttp(url: string | undefined): url is string {
  return Boolean(url && /^https?:\/\//i.test(url));
}

async function loadFeed(url: string) {
  const res = await fetch(url, {
    headers: {
      "User-Agent": "Mozilla/5.0 (compatible; NewsDeskReader/1.0)",
      Accept: "application/rss+xml, application/atom+xml, application/xml, text/xml;q=0.9, */*;q=0.8",
    },
    signal: AbortSignal.timeout(15_000),
    cache: "no-store",
  });
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  return parser.parseString(await res.text());
}

export type FetchResult = { source: string; added: number; error?: string };

/** Fetch one feed and store its new items. Never throws: errors are saved on the source. */
export async function fetchSource(supabase: SupabaseClient, source: FeedSource): Promise<FetchResult> {
  try {
    const feed = await loadFeed(source.url);
    const now = Date.now();
    const rows = (feed.items ?? [])
      .map((item) => {
        const link = item.link?.trim();
        if (!isHttp(link) || !item.title?.trim()) return null;
        const date = item.isoDate ?? item.pubDate;
        const published = date ? new Date(date) : null;
        const publishedOk = published && !Number.isNaN(published.getTime()) ? published : null;
        if (publishedOk && now - publishedOk.getTime() > MAX_AGE_MS) return null;
        const summary = stripHtml(item.contentSnippet ?? item.description ?? item.content ?? item.summary ?? "").slice(0, 1200);
        const image = imageOf(item);
        return {
          source_id: source.id,
          guid: (item.guid ?? item.id ?? link).slice(0, 500),
          link,
          title: stripHtml(item.title).slice(0, 400),
          summary: summary || null,
          image_url: isHttp(image) ? image : null,
          published_at: publishedOk?.toISOString() ?? null,
        };
      })
      .filter((r): r is NonNullable<typeof r> => r !== null)
      .slice(0, PER_FEED);

    let added = 0;
    if (rows.length) {
      const { data, error } = await supabase
        .from("news_feed_items")
        .upsert(rows, { onConflict: "source_id,guid", ignoreDuplicates: true })
        .select("id");
      if (error) throw new Error(error.message);
      added = data?.length ?? 0;
    }
    await supabase
      .from("news_feed_sources")
      .update({ last_fetched_at: new Date().toISOString(), last_error: null })
      .eq("id", source.id);
    return { source: source.name, added };
  } catch (e) {
    const message = e instanceof Error ? e.message : String(e);
    await supabase
      .from("news_feed_sources")
      .update({ last_fetched_at: new Date().toISOString(), last_error: message.slice(0, 500) })
      .eq("id", source.id);
    return { source: source.name, added: 0, error: message };
  }
}

/** Fetch every active feed in parallel. */
export async function fetchAllSources(supabase: SupabaseClient) {
  const { data } = await supabase.from("news_feed_sources").select("*").eq("is_active", true);
  const sources = (data as FeedSource[] | null) ?? [];
  return Promise.all(sources.map((s) => fetchSource(supabase, s)));
}
