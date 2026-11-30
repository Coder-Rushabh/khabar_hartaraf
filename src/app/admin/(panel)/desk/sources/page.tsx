import Link from "next/link";
import { requireEditor } from "@/lib/auth";
import { ActionForm, ConfirmForm, SubmitButton, inputCls, labelCls } from "@/components/admin/forms";
import { deleteFeedSource, saveFeedSource, toggleFeedSource } from "../../../desk-actions";
import type { Category, FeedSource } from "@/lib/types";
import { adminDate } from "@/lib/utils";

export const metadata = { title: "Feed sources" };

const LANGS: [string, string][] = [
  ["hi", "Hindi"],
  ["en", "English"],
  ["mr", "Marathi"],
  ["same", "Same as the source"],
];

export default async function SourcesPage() {
  const { supabase } = await requireEditor();
  const [{ data: sources }, { data: categories }] = await Promise.all([
    supabase.from("news_feed_sources").select("*").order("created_at"),
    supabase.from("news_categories").select("id,name,parent_id,sort_order").order("sort_order"),
  ]);
  const list = (sources as FeedSource[] | null) ?? [];
  const cats = (categories as Pick<Category, "id" | "name" | "parent_id">[] | null) ?? [];
  const catName = Object.fromEntries(cats.map((c) => [c.id, c.name]));

  return (
    <div className="max-w-4xl space-y-6">
      <div>
        <Link href="/admin/desk" className="text-sm font-semibold text-brand hover:underline">← News Desk</Link>
        <h1 className="mt-1 text-2xl font-extrabold">Feed sources</h1>
        <p className="mt-1 text-sm text-muted">
          RSS or Atom feeds to watch. Use the feed address (often ending in <code>/rss</code>, <code>/feed</code> or <code>.xml</code>), not
          the homepage. Only add sources whose terms allow this kind of use.
        </p>
      </div>

      <section className="rounded-lg border border-line bg-surface p-5">
        <h2 className="font-bold">Add a source</h2>
        <SourceFields categories={cats} />
      </section>

      <ul className="space-y-3">
        {list.map((s) => (
          <li key={s.id} className={`rounded-lg border bg-surface p-4 ${s.is_active ? "border-line" : "border-dashed border-line opacity-70"}`}>
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div className="min-w-0">
                <p className="font-bold">
                  {s.name}
                  {!s.is_active && <span className="ml-2 rounded bg-page px-1.5 text-xs font-semibold">paused</span>}
                </p>
                <p className="truncate text-xs text-muted">{s.url}</p>
                <p className="mt-1 text-xs text-muted">
                  Category: {s.category_id ? catName[s.category_id] ?? "—" : "AI chooses"} · Writes in{" "}
                  {LANGS.find(([k]) => k === s.language)?.[1]} · Last checked {adminDate(s.last_fetched_at)}
                </p>
                {s.last_error && <p className="mt-1 text-xs text-red-600">Last error: {s.last_error}</p>}
              </div>
              <div className="flex gap-2">
                <form action={toggleFeedSource}>
                  <input type="hidden" name="id" value={s.id} />
                  <input type="hidden" name="active" value={s.is_active ? "0" : "1"} />
                  <SubmitButton variant="secondary" className="px-3 py-1.5 text-xs">{s.is_active ? "Pause" : "Resume"}</SubmitButton>
                </form>
                <ConfirmForm action={deleteFeedSource} id={s.id} message={`Delete "${s.name}" and all its fetched items?`} />
              </div>
            </div>
            <details className="mt-3">
              <summary className="cursor-pointer text-sm font-semibold text-brand">Edit</summary>
              <SourceFields categories={cats} source={s} />
            </details>
          </li>
        ))}
        {list.length === 0 && <li className="rounded-lg bg-surface p-8 text-center text-muted">No sources yet.</li>}
      </ul>
    </div>
  );
}

function SourceFields({ categories, source }: { categories: Pick<Category, "id" | "name" | "parent_id">[]; source?: FeedSource }) {
  const p = source?.id ?? "new";
  return (
    <ActionForm action={saveFeedSource} resetOnSuccess={!source} className="mt-3 grid gap-3 sm:grid-cols-2">
      {source && <input type="hidden" name="id" value={source.id} />}
      {source && <input type="hidden" name="is_active" value={source.is_active ? "on" : ""} />}
      <div>
        <label htmlFor={`name-${p}`} className={labelCls}>Name</label>
        <input id={`name-${p}`} name="name" required defaultValue={source?.name} placeholder="e.g. BBC Hindi" className={inputCls} />
      </div>
      <div>
        <label htmlFor={`url-${p}`} className={labelCls}>Feed URL</label>
        <input id={`url-${p}`} name="url" type="url" required defaultValue={source?.url} placeholder="https://feeds.bbci.co.uk/hindi/rss.xml" className={inputCls} />
      </div>
      <div>
        <label htmlFor={`cat-${p}`} className={labelCls}>Category for written stories</label>
        <select id={`cat-${p}`} name="category_id" defaultValue={source?.category_id ?? ""} className={inputCls}>
          <option value="">Let the AI choose</option>
          {categories.map((c) => (
            <option key={c.id} value={c.id}>{c.parent_id ? `— ${c.name}` : c.name}</option>
          ))}
        </select>
      </div>
      <div>
        <label htmlFor={`lang-${p}`} className={labelCls}>Write the story in</label>
        <select id={`lang-${p}`} name="language" defaultValue={source?.language ?? "hi"} className={inputCls}>
          {LANGS.map(([k, v]) => (
            <option key={k} value={k}>{v}</option>
          ))}
        </select>
      </div>
      <div className="sm:col-span-2">
        <SubmitButton>{source ? "Save changes" : "Add source & fetch"}</SubmitButton>
      </div>
    </ActionForm>
  );
}
