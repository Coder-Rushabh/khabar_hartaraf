import Link from "next/link";
import { requireStaff } from "@/lib/auth";
import { StatusBadge } from "@/components/admin/StatusBadge";
import { adminDate } from "@/lib/utils";

export default async function Dashboard(props: PageProps<"/admin">) {
  const { supabase, profile } = await requireStaff();
  const sp = await props.searchParams;

  const count = (status?: string) => {
    let q = supabase.from("news_articles").select("id", { count: "exact", head: true });
    if (status) q = q.eq("status", status);
    return q;
  };

  const [all, published, drafts, recent, top, lead] = await Promise.all([
    count(),
    count("published"),
    count("draft"),
    supabase
      .from("news_articles")
      .select("id,title,status,updated_at,category:news_categories(name)")
      .order("updated_at", { ascending: false })
      .limit(8),
    supabase.from("news_articles").select("id,title,views").eq("status", "published").order("views", { ascending: false }).limit(5),
    supabase.from("news_articles").select("id,title").eq("is_lead", true).limit(1).maybeSingle(),
  ]);

  type Row = { id: string; title: string; status: string; updated_at: string; category: { name: string } | null };
  const stats = [
    { label: "Total stories", value: all.count ?? 0 },
    { label: "Published", value: published.count ?? 0 },
    { label: "Drafts", value: drafts.count ?? 0 },
  ];

  return (
    <div className="space-y-8">
      {sp.denied && (
        <p className="rounded-md bg-amber-500/10 p-3 text-sm font-semibold text-amber-700">That page is for admins only.</p>
      )}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-2xl font-extrabold">Welcome, {profile.full_name ?? "editor"} 👋</h1>
        <Link href="/admin/articles/new" className="inline-flex min-h-11 items-center rounded-md bg-brand px-4 font-bold text-white hover:bg-brand-dark">
          + Write a new story
        </Link>
      </div>

      <div className="grid gap-4 sm:grid-cols-3">
        {stats.map((s) => (
          <div key={s.label} className="rounded-lg border border-line bg-surface p-5">
            <p className="text-sm text-muted">{s.label}</p>
            <p className="mt-1 text-3xl font-extrabold tabular-nums">{s.value}</p>
          </div>
        ))}
      </div>

      <div className="rounded-lg border border-line bg-surface p-4 text-sm">
        <span className="font-semibold">Homepage lead story: </span>
        {lead.data ? (
          <Link href={`/admin/articles/${lead.data.id}`} className="text-brand hover:underline">{lead.data.title}</Link>
        ) : (
          <span className="text-muted">none chosen — the newest “Top story” is used. Tick “Lead story” on a story to pick one.</span>
        )}
      </div>

      <div className="grid gap-6 lg:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]">
        <section className="rounded-lg border border-line bg-surface">
          <h2 className="border-b border-line px-5 py-3 font-bold">Recently updated</h2>
          <ul className="divide-y divide-line">
            {((recent.data as Row[] | null) ?? []).map((a) => (
              <li key={a.id}>
                <Link href={`/admin/articles/${a.id}`} className="flex items-center justify-between gap-3 px-5 py-3 hover:bg-page">
                  <span className="min-w-0">
                    <span className="line-clamp-1 font-semibold">{a.title}</span>
                    <span className="text-xs text-muted">{a.category?.name ?? "No category"} · {adminDate(a.updated_at)}</span>
                  </span>
                  <StatusBadge status={a.status} />
                </Link>
              </li>
            ))}
            {!recent.data?.length && <li className="px-5 py-6 text-center text-muted">No stories yet.</li>}
          </ul>
        </section>

        <section className="rounded-lg border border-line bg-surface">
          <h2 className="border-b border-line px-5 py-3 font-bold">Most read</h2>
          <ol className="divide-y divide-line">
            {(top.data ?? []).map((a, i) => (
              <li key={a.id} className="flex items-center gap-3 px-5 py-3">
                <span className="font-extrabold text-brand">{i + 1}</span>
                <Link href={`/admin/articles/${a.id}`} className="line-clamp-1 flex-1 text-sm font-semibold hover:text-brand">{a.title}</Link>
                <span className="text-xs tabular-nums text-muted">{Number(a.views).toLocaleString("en-IN")}</span>
              </li>
            ))}
          </ol>
        </section>
      </div>
    </div>
  );
}
