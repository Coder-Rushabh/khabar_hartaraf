import { getCategories, getFeedItems, getSettings } from "@/lib/data";
import { buildRss } from "@/lib/rss";
import { SITE_URL } from "@/lib/supabase/env";
import { safeDecode } from "@/lib/utils";

export async function generateStaticParams() {
  const cats = (await getCategories()).filter((c) => !c.parent_id);
  return cats.length ? cats.map((c) => ({ category: c.slug })) : [{ category: "national" }];
}

/** Per-section RSS: /politics/feed.xml */
export async function GET(_req: Request, ctx: RouteContext<"/[category]/feed.xml">) {
  const slug = safeDecode((await ctx.params).category);
  const [{ category, items }, settings] = await Promise.all([getFeedItems(slug), getSettings()]);
  if (!category) return new Response("Not found", { status: 404 });
  return buildRss({
    title: `${category.name} – ${settings.site_name}`,
    link: `${SITE_URL}/${category.slug}`,
    selfUrl: `${SITE_URL}/${category.slug}/feed.xml`,
    description: category.description ?? `${category.name} की ताज़ा खबरें`,
    items,
  });
}
