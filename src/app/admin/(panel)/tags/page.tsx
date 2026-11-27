import Link from "next/link";
import { requireEditor } from "@/lib/auth";
import { ActionForm, ConfirmForm, SubmitButton, inputCls } from "@/components/admin/forms";
import { deleteTag, renameTag } from "../../actions";

export const metadata = { title: "Tags" };

export default async function TagsPage() {
  const { supabase } = await requireEditor();
  const { data } = await supabase.from("news_articles").select("tags").limit(10000);
  const counts = new Map<string, number>();
  for (const r of (data as { tags: string[] }[] | null) ?? []) for (const t of r.tags) counts.set(t, (counts.get(t) ?? 0) + 1);
  const tags = Array.from(counts, ([tag, count]) => ({ tag, count })).sort((a, b) => b.count - a.count || a.tag.localeCompare(b.tag));

  return (
    <div className="max-w-4xl space-y-5">
      <div>
        <h1 className="text-2xl font-extrabold">Tags / topics</h1>
        <p className="mt-1 text-sm text-muted">
          Each tag has a topic page at <code>/topic/&lt;tag&gt;</code>. Rename to fix spelling or merge two tags (rename one into the
          other) — the old topic page permanently redirects. Add tags to stories in the story editor.
        </p>
      </div>
      <div className="overflow-x-auto rounded-lg border border-line bg-surface">
        <table className="w-full min-w-[640px] text-sm">
          <thead className="border-b border-line bg-page text-left text-muted">
            <tr>
              <th className="px-4 py-2.5 font-semibold">Tag</th>
              <th className="px-4 py-2.5 font-semibold">Stories</th>
              <th className="px-4 py-2.5 font-semibold">Rename / merge into</th>
              <th className="px-4 py-2.5"><span className="sr-only">Delete</span></th>
            </tr>
          </thead>
          <tbody className="divide-y divide-line">
            {tags.map(({ tag, count }) => (
              <tr key={tag}>
                <td className="px-4 py-2.5 font-mono">
                  <Link href={`/topic/${tag}`} target="_blank" className="hover:text-brand">#{tag}</Link>
                </td>
                <td className="px-4 py-2.5 tabular-nums">{count}</td>
                <td className="px-4 py-2.5">
                  <ActionForm action={renameTag} className="flex gap-2">
                    <input type="hidden" name="from" value={tag} />
                    <input name="to" placeholder="new-tag-name" aria-label={`Rename ${tag}`} className={`${inputCls} py-1.5 font-mono text-sm`} />
                    <SubmitButton variant="secondary" className="px-3 py-1.5 text-xs">Apply</SubmitButton>
                  </ActionForm>
                </td>
                <td className="px-4 py-2.5">
                  <ConfirmForm action={deleteTag} id={tag} label="Remove" message={`Remove #${tag} from all ${count} stories?`} />
                </td>
              </tr>
            ))}
            {tags.length === 0 && <tr><td colSpan={4} className="px-4 py-8 text-center text-muted">No tags yet.</td></tr>}
          </tbody>
        </table>
      </div>
    </div>
  );
}
