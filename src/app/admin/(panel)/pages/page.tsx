import Link from "next/link";
import { requireEditor } from "@/lib/auth";
import { TRUST_PAGES } from "@/lib/trust-pages";
import type { StaticPage } from "@/lib/types";
import { adminDate } from "@/lib/utils";

export const metadata = { title: "Pages" };

export default async function PagesList() {
  const { supabase } = await requireEditor();
  const { data } = await supabase.from("news_pages").select("*").order("title");
  const saved = new Map(((data as StaticPage[] | null) ?? []).map((p) => [p.slug, p]));
  const custom = ((data as StaticPage[] | null) ?? []).filter((p) => !(p.slug in TRUST_PAGES));

  return (
    <div className="max-w-4xl space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-extrabold">Pages</h1>
          <p className="mt-1 text-sm text-muted">Legal and trust pages, plus any custom page (served at <code>/&lt;slug&gt;</code>).</p>
        </div>
        <Link href="/admin/pages/new" className="inline-flex min-h-11 items-center rounded-md bg-brand px-4 font-bold text-white hover:bg-brand-dark">+ New page</Link>
      </div>
      <p className="rounded-md bg-amber-500/10 p-3 text-sm text-amber-800 dark:text-amber-300">
        The built-in text is a starting point, not legal advice. Have a lawyer review Privacy, Terms, Grievance and registration
        details before launch (Indian IT Rules for digital news publishers).
      </p>

      <section className="overflow-hidden rounded-lg border border-line bg-surface">
        <h2 className="border-b border-line px-5 py-3 font-bold">Legal &amp; trust pages</h2>
        <ul className="divide-y divide-line">
          {Object.entries(TRUST_PAGES).map(([slug, p]) => {
            const s = saved.get(slug);
            return (
              <li key={slug} className="flex items-center justify-between gap-3 px-5 py-3">
                <div>
                  <Link href={`/admin/pages/${slug}`} className="font-semibold hover:text-brand" lang="hi">{s?.title ?? p.title}</Link>
                  <p className="text-xs text-muted">
                    /{slug} · {s ? `edited ${adminDate(s.updated_at)}` : "using starter text"}
                    {s && !s.is_published && " · hidden"}
                  </p>
                </div>
                <Link href={`/admin/pages/${slug}`} className="rounded-md border border-line px-3 py-1.5 text-xs font-bold hover:border-brand">Edit</Link>
              </li>
            );
          })}
        </ul>
      </section>

      <section className="overflow-hidden rounded-lg border border-line bg-surface">
        <h2 className="border-b border-line px-5 py-3 font-bold">Custom pages</h2>
        <ul className="divide-y divide-line">
          {custom.map((p) => (
            <li key={p.slug} className="flex items-center justify-between gap-3 px-5 py-3">
              <div>
                <Link href={`/admin/pages/${p.slug}`} className="font-semibold hover:text-brand" lang="hi">{p.title}</Link>
                <p className="text-xs text-muted">/{p.slug} · edited {adminDate(p.updated_at)}{!p.is_published && " · hidden"}</p>
              </div>
              <Link href={`/admin/pages/${p.slug}`} className="rounded-md border border-line px-3 py-1.5 text-xs font-bold hover:border-brand">Edit</Link>
            </li>
          ))}
          {custom.length === 0 && <li className="px-5 py-6 text-center text-sm text-muted">No custom pages yet.</li>}
        </ul>
      </section>
    </div>
  );
}
