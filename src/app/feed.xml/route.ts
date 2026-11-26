import { getFeedItems, getSettings } from "@/lib/data";
import { buildRss } from "@/lib/rss";
import { SITE_URL } from "@/lib/supabase/env";

/** Site-wide RSS: /feed.xml (updates automatically as stories are published). */
export async function GET() {
  const [{ items }, settings] = await Promise.all([getFeedItems(), getSettings()]);
  return buildRss({
    title: settings.site_name,
    link: SITE_URL,
    selfUrl: `${SITE_URL}/feed.xml`,
    description: settings.tagline ?? "",
    items,
  });
}
