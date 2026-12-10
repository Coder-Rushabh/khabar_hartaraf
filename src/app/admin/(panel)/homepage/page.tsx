import Link from "next/link";
import { requireEditor } from "@/lib/auth";
import { SubmitButton, inputCls } from "@/components/admin/forms";
import { addTopStory, moveHomeSection, moveTopStory, removeTopStory, setLeadStory, toggleHomeSection } from "../../actions";
import type { BreakingItem, Category } from "@/lib/types";
import { BREAKING_STORY_MS } from "@/lib/data";
import { BreakingManager } from "./BreakingManager";

type Row = { id: string; title: string; is_lead: boolean; is_featured: boolean; featured_rank: number | null; published_at: string | null };

export const metadata = { title: "Homepage" };

export default async function HomepageControl() {
  const { supabase } = await requireEditor();
  const live = ["published", "scheduled"];
  const now = Date.now();
  const [
    { data: recent },
    { data: top },
    { data: cats },
    { data: settings },
    { data: breakingItems, error: breakingError },
    { data: breakingStories },
  ] = await Promise.all([
    supabase.from("news_articles").select("id,title,is_lead,is_featured,featured_rank,published_at").in("status", live).order("published_at", { ascending: false }).limit(60),
    supabase.from("news_articles").select("id,title,is_lead,is_featured,featured_rank,published_at").in("status", live).eq("is_featured", true)
      .order("featured_rank", { ascending: true, nullsFirst: false }).order("published_at", { ascending: false }).limit(12),
    supabase.from("news_categories").select("*").is("parent_id", null).order("home_sort"),
    supabase.from("news_site_settings").select("show_breaking").eq("id", 1).maybeSingle(),
    supabase.from("news_breaking_items").select("*").order("sort_order").order("created_at", { ascending: false }),
    supabase.from("news_articles").select("id,title").in("status", live).eq("is_breaking", true)
      .gte("published_at", new Date(now - BREAKING_STORY_MS).toISOString()).order("published_at", { ascending: false }).limit(8),
  ]);
  const stories = (recent as Row[] | null) ?? [];
  const topStories = (top as Row[] | null) ?? [];
  const sections = (cats as Category[] | null) ?? [];
  const lead = stories.find((s) => s.is_lead);
  const topOrder = topStories.map((t) => t.id).join(",");
  const sectionOrder = sections.map((c) => c.id).join(",");
  const btn = "grid size-9 place-items-center rounded-md border border-line hover:border-brand disabled:opacity-30";

  return (
    <div className="max-w-4xl space-y-6">
      <div>
        <h1 className="text-2xl font-extrabold">Homepage</h1>
        <p className="mt-1 text-sm text-muted">Changes go live on the site immediately.</p>
      </div>

      <BreakingManager
        on={settings?.show_breaking !== false}
        items={(breakingItems as BreakingItem[] | null) ?? []}
        tableReady={!breakingError}
        stories={(breakingStories as { id: string; title: string }[] | null) ?? []}
        now={now}
      />

      {/* Lead */}
      <section className="rounded-lg border border-line bg-surface p-5">
        <h2 className="font-bold">Lead story</h2>
        <p className="mb-3 text-sm text-muted">The one big story at the top. If none is chosen, the first top story is used.</p>
        {lead && (
          <p className="mb-3 text-sm">
            Now: <Link href={`/admin/articles/${lead.id}`} className="font-semibold text-brand hover:underline" lang="hi">{lead.title}</Link>
          </p>
        )}
        <form action={setLeadStory} className="flex flex-wrap gap-2">
          <select name="id" defaultValue={lead?.id ?? ""} className={`${inputCls} max-w-xl flex-1`} aria-label="Lead story" lang="hi">
            <option value="">— Automatic —</option>
            {stories.map((s) => (
              <option key={s.id} value={s.id}>{s.title}</option>
            ))}
          </select>
          <SubmitButton>Set lead</SubmitButton>
        </form>
      </section>

      {/* Top stories */}
      <section className="rounded-lg border border-line bg-surface p-5">
        <h2 className="font-bold">Top stories (under the lead)</h2>
        <p className="mb-3 text-sm text-muted">The first 4 appear under the lead story. Use the arrows to set the order.</p>
        <ol className="divide-y divide-line">
          {topStories.map((s, i) => (
            <li key={s.id} className="flex items-center gap-2 py-2">
              <span className="w-6 text-sm font-bold text-muted">{i + 1}</span>
              <Link href={`/admin/articles/${s.id}`} className="line-clamp-1 flex-1 text-sm font-semibold hover:text-brand" lang="hi">{s.title}</Link>
              {(["up", "down"] as const).map((dir) => (
                <form key={dir} action={moveTopStory}>
                  <input type="hidden" name="id" value={s.id} />
                  <input type="hidden" name="dir" value={dir} />
                  <input type="hidden" name="order" value={topOrder} />
                  <button className={btn} disabled={dir === "up" ? i === 0 : i === topStories.length - 1} aria-label={`Move ${dir}`}>
                    {dir === "up" ? "↑" : "↓"}
                  </button>
                </form>
              ))}
              <form action={removeTopStory}>
                <input type="hidden" name="id" value={s.id} />
                <button className="rounded-md border border-line px-2 py-1.5 text-xs font-semibold hover:border-brand">Remove</button>
              </form>
            </li>
          ))}
          {topStories.length === 0 && <li className="py-3 text-sm text-muted">No top stories yet.</li>}
        </ol>
        <form action={addTopStory} className="mt-3 flex flex-wrap gap-2">
          <select name="id" className={`${inputCls} max-w-xl flex-1`} aria-label="Add a top story" lang="hi" defaultValue="">
            <option value="" disabled>Add a story…</option>
            {stories.filter((s) => !s.is_featured).map((s) => (
              <option key={s.id} value={s.id}>{s.title}</option>
            ))}
          </select>
          <SubmitButton variant="secondary">Add</SubmitButton>
        </form>
      </section>

      {/* Section blocks */}
      <section className="rounded-lg border border-line bg-surface p-5">
        <h2 className="font-bold">Section blocks</h2>
        <p className="mb-3 text-sm text-muted">Order of the category blocks further down the homepage (separate from the menu order).</p>
        <ol className="divide-y divide-line">
          {sections.map((c, i) => (
            <li key={c.id} className="flex items-center gap-2 py-2">
              <span className="size-3 rounded-full" style={{ backgroundColor: c.color }} aria-hidden />
              <span className={`flex-1 text-sm font-semibold ${c.show_on_home ? "" : "text-muted line-through"}`} lang="hi">{c.name}</span>
              {(["up", "down"] as const).map((dir) => (
                <form key={dir} action={moveHomeSection}>
                  <input type="hidden" name="id" value={c.id} />
                  <input type="hidden" name="dir" value={dir} />
                  <input type="hidden" name="order" value={sectionOrder} />
                  <button className={btn} disabled={dir === "up" ? i === 0 : i === sections.length - 1} aria-label={`Move ${dir}`}>
                    {dir === "up" ? "↑" : "↓"}
                  </button>
                </form>
              ))}
              <form action={toggleHomeSection}>
                <input type="hidden" name="id" value={c.id} />
                <input type="hidden" name="show" value={c.show_on_home ? "0" : "1"} />
                <button className="w-16 rounded-md border border-line px-2 py-1.5 text-xs font-semibold hover:border-brand">{c.show_on_home ? "Hide" : "Show"}</button>
              </form>
            </li>
          ))}
        </ol>
      </section>
    </div>
  );
}
