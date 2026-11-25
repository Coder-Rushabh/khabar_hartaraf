import Link from "next/link";
import { requireStaff } from "@/lib/auth";
import { formatDate, formatViews } from "@/lib/utils";
import { StatusBadge } from "@/components/admin/StatusBadge";

export default async function Dashboard(props: PageProps<"/admin">) {
  const { supabase, profile } = await requireStaff();
  const sp = await props.searchParams;

  const count = (status?: string) => {
    let q = supabase.from("news_articles").select("id", { count: "exact", head: true });
    if (status) q = q.eq("status", status);
    return q;
  };

  const [all, published, drafts, recent, top] = await Promise.all([
    count(),
    count("published"),
    count("draft"),
    supabase
      .from("news_articles")
      .select("id,title,status,updated_at,category:news_categories(name)")
      .order("updated_at", { ascending: false })
      .limit(8),
    supabase
      .from("news_articles")
      .select("id,title,views")
      .eq("status", "published")
      .order("views", { ascending: false })
      .limit(5),
  ]);

  type Row = { id: string; title: string; status: string; updated_at: string; category: { name: string } | null };
  const stats = [
    { label: "कुल खबरें", value: all.count ?? 0 },
    { label: "प्रकाशित", value: published.count ?? 0 },
    { label: "ड्राफ़्ट", value: drafts.count ?? 0 },
  ];

  return (
    <div className="space-y-8">
      {sp.denied && (
        <p className="rounded-md bg-amber-500/10 p-3 text-sm font-semibold text-amber-700">
          यह पेज केवल एडमिन के लिए है।
        </p>
      )}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-2xl font-extrabold">नमस्ते, {profile.full_name ?? "एडिटर"} 👋</h1>
        <Link href="/admin/articles/new" className="rounded-md bg-brand px-4 py-2 font-bold text-white hover:bg-brand-dark">
          + नई खबर लिखें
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

      <div className="grid gap-6 lg:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]">
        <section className="rounded-lg border border-line bg-surface">
          <h2 className="border-b border-line px-5 py-3 font-bold">हाल में बदली गई खबरें</h2>
          <ul className="divide-y divide-line">
            {((recent.data as Row[] | null) ?? []).map((a) => (
              <li key={a.id}>
                <Link href={`/admin/articles/${a.id}`} className="flex items-center justify-between gap-3 px-5 py-3 hover:bg-page">
                  <span className="min-w-0">
                    <span className="line-clamp-1 font-semibold">{a.title}</span>
                    <span className="text-xs text-muted">
                      {a.category?.name ?? "—"} · {formatDate(a.updated_at)}
                    </span>
                  </span>
                  <StatusBadge status={a.status} />
                </Link>
              </li>
            ))}
            {!recent.data?.length && <li className="px-5 py-6 text-center text-muted">अभी कोई खबर नहीं।</li>}
          </ul>
        </section>

        <section className="rounded-lg border border-line bg-surface">
          <h2 className="border-b border-line px-5 py-3 font-bold">सबसे ज़्यादा पढ़ी गईं</h2>
          <ol className="divide-y divide-line">
            {(top.data ?? []).map((a, i) => (
              <li key={a.id} className="flex items-center gap-3 px-5 py-3">
                <span className="font-extrabold text-brand">{i + 1}</span>
                <Link href={`/admin/articles/${a.id}`} className="line-clamp-1 flex-1 text-sm font-semibold hover:text-brand">
                  {a.title}
                </Link>
                <span className="text-xs tabular-nums text-muted">{formatViews(a.views)}</span>
              </li>
            ))}
          </ol>
        </section>
      </div>
    </div>
  );
}
