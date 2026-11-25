import Link from "next/link";
import { requireStaff } from "@/lib/auth";
import { StatusBadge } from "@/components/admin/StatusBadge";
import { ConfirmForm, inputCls } from "@/components/admin/forms";
import { deleteArticle } from "../../actions";
import type { Category } from "@/lib/types";
import { formatDate, formatViews } from "@/lib/utils";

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
    .select("id,title,slug,status,views,published_at,updated_at,is_featured,is_breaking,category:news_categories(name)", { count: "exact" })
    .order("updated_at", { ascending: false })
    .range((page - 1) * PER_PAGE, page * PER_PAGE - 1);
  if (q) query = query.ilike("title", `%${q.replace(/[%_]/g, "")}%`);
  if (status) query = query.eq("status", status);
  if (category) query = query.eq("category_id", category);

  const [{ data, count }, { data: cats }] = await Promise.all([
    query,
    supabase.from("news_categories").select("id,name").order("sort_order"),
  ]);
  type Row = {
    id: string; title: string; slug: string; status: string; views: number;
    published_at: string | null; updated_at: string; is_featured: boolean; is_breaking: boolean;
    category: { name: string } | null;
  };
  const rows = (data as Row[] | null) ?? [];
  const pages = Math.max(1, Math.ceil((count ?? 0) / PER_PAGE));
  const qs = (p: number) => {
    const u = new URLSearchParams({ q, status, category, page: String(p) });
    return `/admin/articles?${u}`;
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-2xl font-extrabold">सभी खबरें <span className="text-base font-normal text-muted">({count ?? 0})</span></h1>
        <Link href="/admin/articles/new" className="rounded-md bg-brand px-4 py-2 font-bold text-white hover:bg-brand-dark">+ नई खबर</Link>
      </div>

      <form className="flex flex-wrap gap-2">
        <input name="q" defaultValue={q} placeholder="शीर्षक से खोजें…" className={`${inputCls} max-w-xs`} />
        <select name="status" defaultValue={status} className={`${inputCls} w-auto`}>
          <option value="">सभी स्थिति</option>
          <option value="published">प्रकाशित</option>
          <option value="draft">ड्राफ़्ट</option>
        </select>
        <select name="category" defaultValue={category} className={`${inputCls} w-auto`}>
          <option value="">सभी श्रेणियाँ</option>
          {((cats as Pick<Category, "id" | "name">[] | null) ?? []).map((c) => (
            <option key={c.id} value={c.id}>{c.name}</option>
          ))}
        </select>
        <button className="rounded-md border border-line bg-surface px-4 font-semibold hover:border-brand">फ़िल्टर</button>
      </form>

      <div className="overflow-x-auto rounded-lg border border-line bg-surface">
        <table className="w-full min-w-[720px] text-sm">
          <thead className="border-b border-line bg-page text-left text-muted">
            <tr>
              <th className="px-4 py-2.5 font-semibold">शीर्षक</th>
              <th className="px-4 py-2.5 font-semibold">श्रेणी</th>
              <th className="px-4 py-2.5 font-semibold">स्थिति</th>
              <th className="px-4 py-2.5 font-semibold">व्यूज़</th>
              <th className="px-4 py-2.5 font-semibold">अपडेट</th>
              <th className="px-4 py-2.5" />
            </tr>
          </thead>
          <tbody className="divide-y divide-line">
            {rows.map((a) => (
              <tr key={a.id} className="hover:bg-page">
                <td className="max-w-md px-4 py-3">
                  <Link href={`/admin/articles/${a.id}`} className="line-clamp-2 font-semibold hover:text-brand">{a.title}</Link>
                  <span className="mt-0.5 flex gap-1.5 text-[11px] font-bold">
                    {a.is_featured && <span className="text-blue-600">टॉप</span>}
                    {a.is_breaking && <span className="text-red-600">ब्रेकिंग</span>}
                  </span>
                </td>
                <td className="px-4 py-3">{a.category?.name ?? "—"}</td>
                <td className="px-4 py-3"><StatusBadge status={a.status} /></td>
                <td className="px-4 py-3 tabular-nums">{formatViews(a.views)}</td>
                <td className="px-4 py-3 text-muted">{formatDate(a.updated_at)}</td>
                <td className="px-4 py-3">
                  <div className="flex items-center justify-end gap-2">
                    <Link href={`/admin/articles/${a.id}`} className="rounded-md border border-line px-3 py-1.5 text-xs font-bold hover:border-brand">एडिट</Link>
                    <ConfirmForm action={deleteArticle} id={a.id} />
                  </div>
                </td>
              </tr>
            ))}
            {rows.length === 0 && (
              <tr><td colSpan={6} className="px-4 py-10 text-center text-muted">कोई खबर नहीं मिली।</td></tr>
            )}
          </tbody>
        </table>
      </div>

      {pages > 1 && (
        <div className="flex items-center justify-center gap-3 text-sm">
          {page > 1 && <Link href={qs(page - 1)} className="rounded-md border border-line bg-surface px-3 py-1.5 font-semibold">← पिछला</Link>}
          <span className="text-muted">पेज {page} / {pages}</span>
          {page < pages && <Link href={qs(page + 1)} className="rounded-md border border-line bg-surface px-3 py-1.5 font-semibold">अगला →</Link>}
        </div>
      )}
    </div>
  );
}
