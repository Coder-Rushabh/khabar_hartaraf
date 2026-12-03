import { notFound } from "next/navigation";
import { requireStaff } from "@/lib/auth";
import { ArticleForm } from "@/components/admin/ArticleForm";
import type { TagOption } from "@/components/admin/TagInput";
import { StatusBadge } from "@/components/admin/StatusBadge";
import { ActionForm, ConfirmForm, SubmitButton, inputCls } from "@/components/admin/forms";
import { addArticleNote, deleteArticle, deleteArticleNote, restoreRevision } from "../../../actions";
import { OverlapBadge } from "@/components/admin/OverlapBadge";
import type { Article, ArticleNote, Category, FeedItem } from "@/lib/types";
import { adminDate } from "@/lib/utils";

/** Fields compared between versions for the "what changed" list. */
const FIELDS: [string, string][] = [
  ["title", "headline"], ["slug", "URL"], ["excerpt", "summary"], ["content", "story text"],
  ["cover_image_url", "image"], ["image_caption", "caption"], ["category_id", "category"], ["tags", "tags"],
  ["status", "status"], ["published_at", "publish time"], ["seo_title", "SEO title"],
  ["seo_description", "meta description"], ["is_lead", "lead"], ["is_featured", "top story"],
  ["is_breaking", "breaking"], ["is_pinned", "pin"], ["author_name", "byline"],
];

type Revision = { id: number; snapshot: Record<string, unknown>; editor_name: string | null; created_at: string };

export default async function EditArticle(props: PageProps<"/admin/articles/[id]">) {
  const { supabase, profile } = await requireStaff();
  const { id } = await props.params;
  const sp = await props.searchParams;
  if (!/^[0-9a-f-]{36}$/i.test(id)) notFound();

  const [{ data: article }, { data: categories }, { data: revisions }, { data: notes }, { data: deskItem }, { data: tagRows }] = await Promise.all([
    supabase.from("news_articles").select("*").eq("id", id).maybeSingle(),
    supabase.from("news_categories").select("*").order("sort_order"),
    supabase.from("news_article_revisions").select("id,snapshot,editor_name,created_at").eq("article_id", id).order("created_at", { ascending: false }).limit(50),
    supabase.from("news_article_notes").select("id,kind,body,created_at").eq("article_id", id).order("created_at", { ascending: false }),
    supabase.from("news_feed_items").select("link,title,research,source:news_feed_sources(name,language)").eq("article_id", id).limit(1).maybeSingle(),
    supabase.from("news_tags").select("slug,name").order("name").limit(10000), // null until the tags migration has run
  ]);
  const desk = deskItem as Pick<FeedItem, "link" | "title" | "research" | "source"> | null;
  if (!article) notFound();
  const a = article as Article;
  const canEdit = profile.role !== "reporter";
  const revs = (revisions as Revision[] | null) ?? [];

  const changed = (i: number) => {
    const cur = revs[i].snapshot;
    const prev = revs[i + 1]?.snapshot;
    if (!prev) return ["created"];
    return FIELDS.filter(([k]) => JSON.stringify(cur[k]) !== JSON.stringify(prev[k])).map(([, label]) => label);
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <h1 className="text-2xl font-extrabold">Edit story</h1>
          <StatusBadge status={a.status} publishedAt={a.published_at} />
        </div>
        {canEdit && <ConfirmForm action={deleteArticle} id={id} label="Delete story" message="Delete this story? This can't be undone." />}
      </div>
      {sp.restored && (
        <p className="rounded-md bg-green-500/10 p-3 text-sm font-semibold text-green-700 dark:text-green-400">
          Older version restored ✓ (status and URL were kept as they are).
        </p>
      )}

      {desk && (
        <section className="rounded-lg border border-amber-500/40 bg-amber-500/5 p-5 text-sm">
          <div className="flex flex-wrap items-center gap-3">
            <h2 className="font-bold">Written by News Desk (AI)</h2>
            {typeof desk.research?.overlap === "number" && <OverlapBadge overlap={desk.research.overlap} flagged={desk.research.flagged} />}
            <span className="text-xs text-muted">Private — not shown on the site</span>
          </div>
          <p className="mt-2">
            Based on: <a href={desk.link} target="_blank" rel="noopener noreferrer" className="text-brand hover:underline" lang="hi">{desk.title}</a>
            {desk.source?.name && <span className="text-muted"> ({desk.source.name})</span>}
          </p>
          <p className="mt-1 text-muted">
            Check every name, number and quote against the sources below before publishing. Replace the photo with one you have the rights to.
          </p>
          {desk.research?.notes && <p className="mt-2 whitespace-pre-wrap rounded bg-page p-2 text-xs" lang="hi">{desk.research.notes}</p>}
          {!!desk.research?.sources?.length && (
            <ol className="mt-2 list-decimal space-y-0.5 pl-5 text-xs">
              {desk.research.sources.map((s) => (
                <li key={s.url}>
                  <a href={s.url} target="_blank" rel="noopener noreferrer" className="break-all text-brand hover:underline">{s.title || s.url}</a>
                </li>
              ))}
            </ol>
          )}
          {!!desk.research?.overlap_phrases?.length && (
            <details className="mt-2 text-xs">
              <summary className="cursor-pointer font-semibold">Phrases that also appear in a source ({desk.research.overlap_phrases.length})</summary>
              <ul className="mt-1 list-disc pl-5" lang="hi">
                {desk.research.overlap_phrases.map((ph) => <li key={ph}>{ph}</li>)}
              </ul>
            </details>
          )}
        </section>
      )}

      <ArticleForm
        key={a.updated_at}
        article={a}
        categories={(categories as Category[] | null) ?? []}
        allTags={(tagRows as TagOption[] | null) ?? []}
        savedNotice={Boolean(sp.saved)}
        role={profile.role}
      />

      <div className="grid gap-5 xl:grid-cols-2">
        {/* Corrections & update notes */}
        <section className="rounded-lg border border-line bg-surface p-5">
          <h2 className="font-bold">Corrections &amp; update notes</h2>
          <p className="mt-1 text-sm text-muted">
            Shown on the story: “अपडेट” notes at the top, “सुधार” (correction) notes at the end. Corrections are also added to
            the story’s structured data for Google.
          </p>
          {canEdit ? (
            <ActionForm action={addArticleNote} resetOnSuccess className="mt-4 space-y-2">
              <input type="hidden" name="article_id" value={id} />
              <div className="flex gap-2">
                <select name="kind" defaultValue="update" aria-label="Type" className={`${inputCls} w-auto`}>
                  <option value="update">Update</option>
                  <option value="correction">Correction</option>
                </select>
                <input name="body" lang="hi" required placeholder="e.g. मृतकों की संख्या 5 से बढ़कर 7 हुई" aria-label="Note" className={inputCls} />
              </div>
              <SubmitButton variant="secondary">Add note</SubmitButton>
            </ActionForm>
          ) : (
            <p className="mt-3 text-sm text-muted">Editors add notes once the story is published.</p>
          )}
          <ul className="mt-4 divide-y divide-line">
            {((notes as ArticleNote[] | null) ?? []).map((n) => (
              <li key={n.id} className="flex items-start justify-between gap-3 py-2 text-sm">
                <span>
                  <b className={n.kind === "correction" ? "text-brand" : ""}>{n.kind === "correction" ? "Correction" : "Update"}</b>{" "}
                  <span className="text-muted">({adminDate(n.created_at)})</span> — <span lang="hi">{n.body}</span>
                </span>
                {canEdit && <ConfirmForm action={deleteArticleNote} id={n.id} label="Remove" message="Remove this note?" />}
              </li>
            ))}
          </ul>
        </section>

        {/* Edit history */}
        <section className="rounded-lg border border-line bg-surface p-5">
          <h2 className="font-bold">Edit history</h2>
          <p className="mt-1 text-sm text-muted">Every save is kept. Restore brings back the text, images, category, tags and SEO of that version.</p>
          <ol className="mt-4 max-h-[420px] divide-y divide-line overflow-y-auto">
            {revs.map((r, i) => (
              <li key={r.id} className="flex items-start justify-between gap-3 py-2.5 text-sm">
                <div className="min-w-0">
                  <p>
                    <b>{r.editor_name ?? "Unknown"}</b> <span className="text-muted">· {adminDate(r.created_at)}</span>
                    {i === 0 && <span className="ml-2 rounded bg-page px-1.5 text-xs font-semibold">current</span>}
                  </p>
                  <p className="text-xs text-muted">Changed: {changed(i).join(", ") || "flags only"}</p>
                </div>
                {i > 0 && canEdit && (
                  <form action={restoreRevision}>
                    <input type="hidden" name="revision_id" value={r.id} />
                    <SubmitButton variant="secondary" className="px-3 py-1.5 text-xs">Restore</SubmitButton>
                  </form>
                )}
              </li>
            ))}
            {revs.length === 0 && <li className="py-4 text-sm text-muted">No history yet.</li>}
          </ol>
        </section>
      </div>
    </div>
  );
}
