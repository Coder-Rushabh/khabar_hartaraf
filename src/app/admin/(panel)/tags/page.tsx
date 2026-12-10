import Link from "next/link";
import { requireEditor } from "@/lib/auth";
import { ActionForm, ConfirmForm, SubmitButton, inputCls, labelCls } from "@/components/admin/forms";
import { createTag, deleteTag, saveTag } from "../../actions";
import { TAG_INDEX_MIN, tagIndexable } from "@/lib/data";
import type { Tag } from "@/lib/types";

export const metadata = { title: "Tags" };

const INDEX_LABEL = {
  auto: `Automatic (indexed from ${TAG_INDEX_MIN} stories)`,
  index: "Index",
  noindex: "NoIndex",
} as const;

export default async function TagsPage(props: PageProps<"/admin/tags">) {
  const { supabase } = await requireEditor();
  const sp = await props.searchParams;
  const q = (Array.isArray(sp.q) ? sp.q[0] : sp.q)?.trim().toLowerCase() ?? "";

  const [{ data: rows, error }, { data: articles }] = await Promise.all([
    supabase.from("news_tags").select("*").order("name").limit(10000),
    supabase.from("news_articles").select("tags").limit(10000),
  ]);
  const counts = new Map<string, number>();
  for (const r of (articles as { tags: string[] }[] | null) ?? []) for (const t of r.tags) counts.set(t, (counts.get(t) ?? 0) + 1);

  const all = (rows as Tag[] | null) ?? [];
  const tags = all
    .filter((t) => !q || t.name.toLowerCase().includes(q) || t.slug.includes(q))
    .sort((a, b) => (counts.get(b.slug) ?? 0) - (counts.get(a.slug) ?? 0) || a.name.localeCompare(b.name))
    .slice(0, 300);

  return (
    <div className="max-w-5xl space-y-5">
      <div>
        <h1 className="text-2xl font-extrabold">Website tags</h1>
        <p className="mt-1 text-sm text-muted">
          Tags group stories by topic, person, place or subject. They link related stories and each has a topic page at{" "}
          <code>/topic/&lt;slug&gt;</code>. They are <b>not</b> social-media hashtags; those are set per story in the editor and only
          used in share captions. Changing tags here never changes story text or captions.
        </p>
      </div>

      {error ? (
        <p className="rounded-md bg-amber-500/10 px-3 py-2 text-sm font-semibold text-amber-700">
          Run the database update <code>supabase/migrations/20261207000000_avif_and_tags.sql</code> to manage tags (names, SEO, indexing).
        </p>
      ) : (
        <>
          <details className="rounded-lg border border-line bg-surface p-4">
            <summary className="cursor-pointer font-bold">+ New tag</summary>
            <ActionForm action={createTag} resetOnSuccess className="mt-4">
              <TagFields />
              <SubmitButton className="mt-4">Create tag</SubmitButton>
            </ActionForm>
          </details>

          <form className="flex gap-2">
            <input name="q" aria-label="Search tags" defaultValue={q} placeholder="Search tags…" className={`${inputCls} max-w-sm`} />
            <button className="min-h-10 rounded-md border border-line bg-surface px-4 font-semibold hover:border-brand">Search</button>
          </form>

          <p className="text-sm text-muted">
            {all.length} tags{q && ` · ${tags.length} match`}
            {tags.length === 300 && " · showing the first 300"}
          </p>

          <ul className="divide-y divide-line overflow-hidden rounded-lg border border-line bg-surface">
            {tags.map((t) => {
              const count = counts.get(t.slug) ?? 0;
              const indexed = tagIndexable(t, count);
              return (
                <li key={t.slug}>
                  <details className="group">
                    <summary className="flex cursor-pointer flex-wrap items-center gap-x-4 gap-y-1 px-4 py-3 hover:bg-page">
                      <span className="min-w-0 flex-1">
                        <span className="font-bold">{t.name}</span>{" "}
                        <span className="font-mono text-xs text-muted">/topic/{t.slug}</span>
                      </span>
                      <span className="text-sm tabular-nums text-muted">{count} {count === 1 ? "story" : "stories"}</span>
                      <span
                        className={`rounded-full px-2 py-0.5 text-xs font-semibold ${indexed ? "bg-green-500/10 text-green-700 dark:text-green-400" : "bg-line text-muted"}`}
                        title={INDEX_LABEL[t.index_mode]}
                      >
                        {indexed ? "Indexed" : "NoIndex"}
                        {t.index_mode === "auto" && !indexed && " (thin)"}
                      </span>
                      <span className="text-sm font-semibold text-brand group-open:hidden">Edit</span>
                    </summary>
                    <div className="space-y-3 border-t border-line bg-page/50 p-4">
                      <ActionForm action={saveTag}>
                        <input type="hidden" name="original_slug" value={t.slug} />
                        <TagFields tag={t} />
                        <p className="mt-2 text-xs text-muted">
                          Changing the slug renames the tag on all {count} stories and the old topic page redirects. Entering the slug of
                          another tag merges this tag into it.
                        </p>
                        <SubmitButton className="mt-3">Save</SubmitButton>
                      </ActionForm>
                      <div className="flex items-center justify-between gap-3">
                        <Link href={`/topic/${t.slug}`} target="_blank" className="text-sm font-semibold text-brand hover:underline">
                          View topic page ↗
                        </Link>
                        <ConfirmForm action={deleteTag} id={t.slug} label="Delete tag" message={`Delete “${t.name}” and remove it from all ${count} stories?`} />
                      </div>
                    </div>
                  </details>
                </li>
              );
            })}
            {tags.length === 0 && <li className="px-4 py-8 text-center text-muted">No tags {q ? "match your search" : "yet"}.</li>}
          </ul>
        </>
      )}
    </div>
  );
}

function TagFields({ tag }: { tag?: Tag }) {
  const id = (k: string) => `${k}-${tag?.slug ?? "new"}`;
  return (
    <div className="grid gap-3 sm:grid-cols-2">
      <div>
        <label className={labelCls} htmlFor={id("name")}>Name</label>
        <input id={id("name")} name="name" lang="hi" required maxLength={80} defaultValue={tag?.name} placeholder="नरेंद्र मोदी" className={inputCls} />
        <p className="mt-1 text-xs text-muted">Shown on the site. No # needed.</p>
      </div>
      <div>
        <label className={labelCls} htmlFor={id("slug")}>URL slug</label>
        <input id={id("slug")} name="slug" maxLength={60} pattern="[a-z0-9]+(-[a-z0-9]+)*" defaultValue={tag?.slug} placeholder="narendra-modi" className={`${inputCls} font-mono`} />
        <p className="mt-1 text-xs text-muted">
          English letters, numbers and hyphens. Names, places and English words use their usual English spelling
          (<code>supreme-court</code>, <code>tamil-nadu</code>, <code>donald-trump</code>); one topic per tag, not a phrase.{" "}
          {tag ? "" : "Empty = made from the name."}
        </p>
      </div>
      <div className="sm:col-span-2">
        <label className={labelCls} htmlFor={id("description")}>Description <span className="font-normal text-muted">(shown on the topic page)</span></label>
        <textarea id={id("description")} name="description" lang="hi" rows={2} maxLength={1000} defaultValue={tag?.description ?? ""} className={inputCls} />
      </div>
      <div>
        <label className={labelCls} htmlFor={id("seo_title")}>SEO title</label>
        <input id={id("seo_title")} name="seo_title" lang="hi" maxLength={200} defaultValue={tag?.seo_title ?? ""} placeholder="Empty = “<name> से जुड़ी ताज़ा खबरें”" className={inputCls} />
      </div>
      <div>
        <label className={labelCls} htmlFor={id("index_mode")}>Search engine indexing</label>
        <select id={id("index_mode")} name="index_mode" defaultValue={tag?.index_mode ?? "auto"} className={inputCls}>
          {(Object.keys(INDEX_LABEL) as (keyof typeof INDEX_LABEL)[]).map((k) => (
            <option key={k} value={k}>{INDEX_LABEL[k]}</option>
          ))}
        </select>
      </div>
      <div className="sm:col-span-2">
        <label className={labelCls} htmlFor={id("seo_description")}>SEO description</label>
        <textarea id={id("seo_description")} name="seo_description" lang="hi" rows={2} maxLength={300} defaultValue={tag?.seo_description ?? ""} placeholder="Empty = the description above, or a default" className={inputCls} />
      </div>
    </div>
  );
}
