import { requireEditor } from "@/lib/auth";
import { ActionForm, ConfirmForm, SubmitButton, inputCls } from "@/components/admin/forms";
import { deleteRedirect, saveRedirect } from "../../actions";
import { adminDate } from "@/lib/utils";

export const metadata = { title: "Redirects" };

type Row = { from_path: string; to_path: string; status_code: number; created_at: string };

export default async function RedirectsPage(props: PageProps<"/admin/redirects">) {
  const { supabase } = await requireEditor();
  const sp = await props.searchParams;
  const q = (Array.isArray(sp.q) ? sp.q[0] : sp.q)?.trim() ?? "";
  let req = supabase.from("news_redirects").select("*").order("created_at", { ascending: false }).limit(200);
  if (q) req = req.or(`from_path.ilike.%${q.replace(/[%_,()]/g, " ")}%,to_path.ilike.%${q.replace(/[%_,()]/g, " ")}%`);
  const { data } = await req;
  const rows = (data as Row[] | null) ?? [];

  return (
    <div className="max-w-5xl space-y-5">
      <div>
        <h1 className="text-2xl font-extrabold">Redirects</h1>
        <p className="mt-1 text-sm text-muted">
          Changing a published story, category, video or author address adds a 301 here automatically. Add your own for old
          links. Use <b>301</b> for permanent moves (passes Google ranking), <b>302</b> only for temporary ones.
        </p>
      </div>

      <section className="rounded-lg border border-line bg-surface p-5">
        <h2 className="mb-3 font-bold">Add a redirect</h2>
        <ActionForm action={saveRedirect} resetOnSuccess className="flex flex-wrap items-center gap-2">
          <input name="from" required placeholder="/old-address" aria-label="Old address" className={`${inputCls} min-w-48 flex-1 font-mono`} />
          <span aria-hidden>→</span>
          <input name="to" required placeholder="/new-address or https://…" aria-label="New address" className={`${inputCls} min-w-48 flex-1 font-mono`} />
          <select name="status_code" defaultValue="301" aria-label="Type" className={`${inputCls} w-auto`}>
            <option value="301">301 permanent</option>
            <option value="302">302 temporary</option>
          </select>
          <SubmitButton className="min-h-10">Add</SubmitButton>
        </ActionForm>
      </section>

      <form className="flex gap-2">
        <input name="q" aria-label="Search redirects" defaultValue={q} placeholder="Search addresses…" className={`${inputCls} max-w-sm`} />
        <button className="min-h-10 rounded-md border border-line bg-surface px-4 font-semibold hover:border-brand">Search</button>
      </form>

      <div className="overflow-x-auto rounded-lg border border-line bg-surface">
        <table className="w-full min-w-[680px] text-sm">
          <thead className="border-b border-line bg-page text-left text-muted">
            <tr>
              <th className="px-4 py-2.5 font-semibold">From</th>
              <th className="px-4 py-2.5 font-semibold">To</th>
              <th className="px-4 py-2.5 font-semibold">Type</th>
              <th className="px-4 py-2.5 font-semibold">Added</th>
              <th className="px-4 py-2.5"><span className="sr-only">Delete</span></th>
            </tr>
          </thead>
          <tbody className="divide-y divide-line">
            {rows.map((r) => (
              <tr key={r.from_path}>
                <td className="px-4 py-2.5 font-mono text-xs">{r.from_path}</td>
                <td className="px-4 py-2.5 font-mono text-xs">{r.to_path}</td>
                <td className="px-4 py-2.5">{r.status_code}</td>
                <td className="px-4 py-2.5 text-muted">{adminDate(r.created_at)}</td>
                <td className="px-4 py-2.5"><ConfirmForm action={deleteRedirect} id={r.from_path} message={`Delete the redirect from ${r.from_path}? That old address will show "not found".`} /></td>
              </tr>
            ))}
            {rows.length === 0 && <tr><td colSpan={5} className="px-4 py-8 text-center text-muted">No redirects yet.</td></tr>}
          </tbody>
        </table>
      </div>
    </div>
  );
}
