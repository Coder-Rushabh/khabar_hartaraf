import Link from "next/link";
import { requireStaff } from "@/lib/auth";
import { STATUS_OPTIONS, StatusBadge } from "@/components/admin/StatusBadge";
import { ConfirmForm, inputCls } from "@/components/admin/forms";
import { deleteArticle } from "../../actions";
import type { Category } from "@/lib/types";
import { adminDate } from "@/lib/utils";

const PER_PAGE = 25;

export default async function ArticlesList(props: PageProps<"/admin/articles">) {
  const { supabase } = await requireStaff();
  const sp = await props.searchParams;
  const one = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v) ?? "";
  const q = one(sp.q).trim();
  const status = one(sp.status);
  const category = one(sp.category);
  const page = Math.max(1, Number(one(sp.page)) || 1);

  let query = supabase
    .from("news_articles")
    .select("id,title,slug,status,views,published_at,updated_at,is_lead,is_featured,is_breaking,category:news_categories(name)", { count: "exact" })
    .order("updated_at", { ascending: false })
    .range((page - 1) * PER_PAGE, page * PER_PAGE - 1);
  if (q) query = query.ilike("title", `%${q.replace(/[%_]/g, "")}%`);
  if (status) query = query.eq("status", status);
  if (category) query = query.eq("category_id", category);

  const [{ data, count }, { data: cats }] = await Promise.all([
    query,
    supabase.from("news_categories").select("id,name,parent_id").order("sort_order"),
  ]);
  type Row = {
    id: string; title: string; slug: string; status: string; views: number;
    published_at: string | null; updated_at: string; is_lead: boolean; is_featured: boolean; is_breaking: boolean;
    category: { name: string } | null;
  };
  const rows = (data as Row[] | null) ?? [];
  const pages = Math.max(1, Math.ceil((count ?? 0) / PER_PAGE));
  const qs = (p: number) => `/admin/articles?${new URLSearchParams({ q, status, category, page: String(p) })}`;

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-2xl font-extrabold">All stories <span className="text-base font-normal text-muted">({count ?? 0})</span></h1>
        <Link href="/admin/articles/new" className="inline-flex min-h-11 items-center rounded-md bg-brand px-4 font-bold text-white hover:bg-brand-dark">+ New story</Link>
      </div>

      <form className="flex flex-wrap gap-2">
        <input name="q" aria-label="Search stories" defaultValue={q} placeholder="Search by headline…" className={`${inputCls} max-w-xs`} />
        <select name="status" aria-label="Filter by status" defaultValue={status} className={`${inputCls} w-auto`}>
          <option value="">Any status</option>
          {STATUS_OPTIONS.map(([v, l]) => (
            <option key={v} value={v}>{l}</option>
          ))}
        </select>
        <select name="category" aria-label="Filter by category" defaultValue={category} className={`${inputCls} w-auto`}>
          <option value="">All categories</option>
          {((cats as Pick<Category, "id" | "name" | "parent_id">[] | null) ?? []).map((c) => (
            <option key={c.id} value={c.id}>{c.parent_id ? `— ${c.name}` : c.name}</option>
          ))}
        </select>
        <button className="min-h-10 rounded-md border border-line bg-surface px-4 font-semibold hover:border-brand">Filter</button>
      </form>

      <div className="overflow-x-auto rounded-lg border border-line bg-surface">
        <table className="w-full min-w-[760px] text-sm">
          <thead className="border-b border-line bg-page text-left text-muted">
            <tr>
              <th className="px-4 py-2.5 font-semibold">Headline</th>
              <th className="px-4 py-2.5 font-semibold">Category</th>
              <th className="px-4 py-2.5 font-semibold">Status</th>
              <th className="px-4 py-2.5 font-semibold">Views</th>
              <th className="px-4 py-2.5 font-semibold">Updated</th>
              <th className="px-4 py-2.5"><span className="sr-only">Actions</span></th>
            </tr>
          </thead>
          <tbody className="divide-y divide-line">
            {rows.map((a) => (
              <tr key={a.id} className="hover:bg-page">
                <td className="max-w-md px-4 py-3">
                  <Link href={`/admin/articles/${a.id}`} className="line-clamp-2 font-semibold hover:text-brand">{a.title}</Link>
                  <span className="mt-0.5 flex flex-wrap gap-1.5 text-[11px] font-bold">
                    <span className="font-mono font-normal text-muted">{a.slug}</span>
                    {a.is_lead && <span className="text-purple-600">LEAD</span>}
                    {a.is_featured && <span className="text-blue-600">TOP</span>}
                    {a.is_breaking && <span className="text-red-600">BREAKING</span>}
                  </span>
                </td>
                <td className="px-4 py-3">{a.category?.name ?? "—"}</td>
                <td className="px-4 py-3"><StatusBadge status={a.status} publishedAt={a.published_at} /></td>
                <td className="px-4 py-3 tabular-nums">{Number(a.views).toLocaleString("en-IN")}</td>
                <td className="px-4 py-3 text-muted">{adminDate(a.updated_at)}</td>
                <td className="px-4 py-3">
                  <div className="flex items-center justify-end gap-2">
                    <Link href={`/admin/articles/${a.id}`} className="rounded-md border border-line px-3 py-1.5 text-xs font-bold hover:border-brand">Edit</Link>
                    <ConfirmForm action={deleteArticle} id={a.id} message={`Delete “${a.title}”? This can't be undone.`} />
                  </div>
                </td>
              </tr>
            ))}
            {rows.length === 0 && (
              <tr><td colSpan={6} className="px-4 py-10 text-center text-muted">No stories found.</td></tr>
            )}
          </tbody>
        </table>
      </div>

      {pages > 1 && (
        <div className="flex items-center justify-center gap-3 text-sm">
          {page > 1 && <Link href={qs(page - 1)} className="rounded-md border border-line bg-surface px-3 py-1.5 font-semibold">← Previous</Link>}
          <span className="text-muted">Page {page} of {pages}</span>
          {page < pages && <Link href={qs(page + 1)} className="rounded-md border border-line bg-surface px-3 py-1.5 font-semibold">Next →</Link>}
        </div>
      )}
    </div>
  );
}
