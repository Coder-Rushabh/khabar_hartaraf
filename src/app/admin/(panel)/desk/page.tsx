import Link from "next/link";
import { requireEditor } from "@/lib/auth";
import { ActionForm, SubmitButton } from "@/components/admin/forms";
import { workerStatus } from "@/lib/desk/runner";
import { clearRejected, fetchFeeds, reviewItems, startDeskWorker } from "../../desk-actions";
import type { FeedItem, FeedItemStatus } from "@/lib/types";
import { adminDate } from "@/lib/utils";
import { OverlapBadge } from "@/components/admin/OverlapBadge";
import { AutoRefresh, OptimisticRow, ReviewForm, SelectAll } from "./DeskClient";

export const metadata = { title: "News Desk" };

type Tab = "new" | "queue" | "drafted" | "failed" | "rejected";
const TABS: { key: Tab; label: string; statuses: FeedItemStatus[] }[] = [
  { key: "new", label: "Incoming", statuses: ["new"] },
  { key: "queue", label: "Approved / writing", statuses: ["approved", "processing"] },
  { key: "drafted", label: "Written", statuses: ["drafted"] },
  { key: "failed", label: "Failed", statuses: ["failed"] },
  { key: "rejected", label: "Rejected", statuses: ["rejected"] },
];

const ACTIONS: Record<Tab, { decision: string; label: string; variant?: "primary" | "secondary" | "danger" }[]> = {
  new: [
    { decision: "approve", label: "Approve & write" },
    { decision: "reject", label: "Reject", variant: "secondary" },
  ],
  queue: [{ decision: "reject", label: "Cancel (reject)", variant: "secondary" }],
  drafted: [{ decision: "retry", label: "Write again", variant: "secondary" }],
  failed: [
    { decision: "retry", label: "Retry", variant: "primary" },
    { decision: "reject", label: "Reject", variant: "secondary" },
  ],
  rejected: [{ decision: "restore", label: "Move back to incoming", variant: "secondary" }],
};

const LANG: Record<string, string> = { hi: "Hindi", en: "English", mr: "Marathi", same: "Same as source" };

export default async function DeskPage(props: PageProps<"/admin/desk">) {
  const { supabase } = await requireEditor();
  const sp = await props.searchParams;
  const raw = Array.isArray(sp.tab) ? sp.tab[0] : sp.tab;
  const tab = TABS.find((t) => t.key === raw) ?? TABS[0];

  const [list, sourceCount, ...counts] = await Promise.all([
    supabase
      .from("news_feed_items")
      .select("*,source:news_feed_sources(name,language)")
      .in("status", tab.statuses)
      .order(tab.key === "new" ? "published_at" : "processed_at", { ascending: false, nullsFirst: false })
      .order("fetched_at", { ascending: false })
      .limit(150),
    supabase.from("news_feed_sources").select("id", { count: "exact", head: true }),
    ...TABS.map((t) => supabase.from("news_feed_items").select("id", { count: "exact", head: true }).in("status", t.statuses)),
  ]);
  const items = (list.data as FeedItem[] | null) ?? [];
  const count = Object.fromEntries(TABS.map((t, i) => [t.key, counts[i].count ?? 0])) as Record<Tab, number>;
  const waiting = count.queue;
  const worker = workerStatus();

  return (
    <div className="max-w-5xl space-y-5">
      <AutoRefresh active={waiting > 0 || worker.running} seconds={5} />
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="text-2xl font-extrabold">News Desk</h1>
          <p className="mt-1 max-w-2xl text-sm text-muted">
            Latest stories from your RSS sources. Approve the ones worth covering — the News Desk worker researches each one on the web,
            writes an original story and submits it to <Link href="/admin/articles" className="text-brand hover:underline">All stories</Link>{" "}
            as <b>In review</b>. Nothing is published without an editor.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Link href="/admin/desk/sources" className="rounded-md border border-line bg-surface px-4 py-2 text-sm font-bold hover:border-brand">
            Feed sources ({sourceCount.count ?? 0})
          </Link>
          <ActionForm action={fetchFeeds} className="contents">
            <SubmitButton>Fetch latest news</SubmitButton>
          </ActionForm>
        </div>
      </div>

      {worker.available ? (
        <section className="rounded-lg border border-line bg-surface p-4 text-sm">
          <div className="flex flex-wrap items-center gap-3">
            <span className={`size-2.5 rounded-full ${worker.running ? "animate-pulse bg-green-500" : "bg-muted/50"}`} aria-hidden />
            <p className="font-semibold">
              Writer {worker.running ? "is working" : "is idle"}
              {worker.running && worker.startedAt && <span className="font-normal text-muted"> · started {adminDate(new Date(worker.startedAt).toISOString())}</span>}
              {!worker.running && waiting > 0 && (
                <span className="font-normal text-amber-700 dark:text-amber-400">
                  {" "}· {waiting} approved {waiting === 1 ? "story" : "stories"} waiting
                </span>
              )}
            </p>
            <span className="grow" />
            {!worker.running && (
              <form action={startDeskWorker}>
                <SubmitButton variant={waiting > 0 ? "primary" : "secondary"} className="px-3 py-1.5 text-xs">Start writer</SubmitButton>
              </form>
            )}
          </div>
          <p className="mt-1 text-xs text-muted">
            Starts by itself when you approve stories, and stops when the queue is empty. It uses Claude Code signed in on this computer.
          </p>
          {worker.log.length > 0 && (
            <details open={worker.running} className="mt-2">
              <summary className="cursor-pointer text-xs font-semibold">
                {worker.running ? "Live log" : `Last run log${worker.lastRunAt ? ` · ${adminDate(new Date(worker.lastRunAt).toISOString())}` : ""}`}
              </summary>
              <pre className="mt-1 max-h-60 overflow-auto whitespace-pre-wrap rounded bg-page p-2 font-mono text-[12px] leading-relaxed" lang="hi">
                {worker.log.join("\n")}
              </pre>
            </details>
          )}
        </section>
      ) : (
        waiting > 0 && (
          <div className="rounded-lg border border-amber-500/40 bg-amber-500/10 p-4 text-sm">
            <p className="font-semibold">
              {waiting} {waiting === 1 ? "story is" : "stories are"} approved and waiting for the worker.
            </p>
            <p className="mt-1 text-muted">
              The worker runs on the computer where Claude Code is signed in. In the project folder run{" "}
              <code className="rounded bg-page px-1.5 py-0.5 font-mono text-[13px]">npm run desk</code>. This page updates by itself.
            </p>
          </div>
        )
      )}

      <nav className="flex flex-wrap gap-2 text-sm" aria-label="Filter by status">
        {TABS.map((t) => (
          <Link
            key={t.key}
            href={t.key === "new" ? "/admin/desk" : `/admin/desk?tab=${t.key}`}
            className={`rounded-full border px-3 py-1 font-semibold ${tab.key === t.key ? "border-brand bg-brand text-white" : "border-line bg-surface"}`}
          >
            {t.label} <span className="opacity-70">({count[t.key]})</span>
          </Link>
        ))}
      </nav>

      <ReviewForm id="desk-items" action={reviewItems} className="space-y-3">
        {items.length > 0 && (
          <div className="sticky top-0 z-10 flex flex-wrap items-center gap-3 rounded-lg border border-line bg-surface/95 px-4 py-3 backdrop-blur">
            <SelectAll formId="desk-items" />
            <span className="grow" />
            {ACTIONS[tab.key].map((a) => (
              <SubmitButton key={a.decision} name="decision" value={a.decision} variant={a.variant ?? "primary"}>
                {a.label}
              </SubmitButton>
            ))}
          </div>
        )}

        <ul className="space-y-3">
          {items.map((item) => (
            <OptimisticRow key={item.id} id={item.id}>
              <ItemRow item={item} />
            </OptimisticRow>
          ))}
          {items.length === 0 && (
            <li className="rounded-lg bg-surface p-8 text-center text-muted">
              {tab.key === "new"
                ? (sourceCount.count ?? 0) === 0
                  ? "No feed sources yet — add some under Feed sources, then fetch."
                  : "Nothing new. Press “Fetch latest news” to check the feeds."
                : "Nothing here."}
            </li>
          )}
        </ul>
      </ReviewForm>

      {tab.key === "rejected" && count.rejected > 0 && (
        <form action={clearRejected}>
          <SubmitButton variant="danger" className="text-xs">Delete all rejected items</SubmitButton>
        </form>
      )}
    </div>
  );
}

function ItemRow({ item }: { item: FeedItem }) {
  const r = item.research;
  const busy = item.status === "processing";
  return (
    <li className="flex gap-3 rounded-lg border border-line bg-surface p-4">
      <input
        type="checkbox"
        name="ids"
        value={item.id}
        disabled={busy}
        aria-label={`Select: ${item.title}`}
        className="mt-1 size-4 shrink-0 accent-brand"
      />
      <div className="min-w-0 grow">
        <p className="text-xs text-muted">
          <b className="text-ink">{item.source?.name ?? "Unknown source"}</b> · {adminDate(item.published_at ?? item.fetched_at)}
          {item.source?.language && <> · writes in {LANG[item.source.language]}</>}
        </p>
        <a href={item.link} target="_blank" rel="noopener noreferrer" className="mt-1 block font-bold leading-snug hover:text-brand" lang="hi">
          {item.title} <span className="text-xs font-normal text-muted">↗</span>
        </a>
        {item.summary && <p className="mt-1 line-clamp-3 text-sm text-muted" lang="hi">{item.summary}</p>}

        {item.status === "approved" && <p className="mt-2 text-xs font-semibold text-amber-700 dark:text-amber-400">Waiting for the worker…</p>}
        {busy && (
          <p className="mt-2 animate-pulse text-xs font-semibold text-amber-700 dark:text-amber-400">
            Researching &amp; writing… (started {adminDate(item.started_at)})
          </p>
        )}
        {item.status === "failed" && (
          <p className="mt-2 rounded bg-red-500/10 px-2 py-1 text-xs text-red-600">
            Failed after {item.attempts} attempt{item.attempts === 1 ? "" : "s"}: {item.error ?? "unknown error"}
          </p>
        )}
        {item.status === "drafted" && (
          <div className="mt-2 space-y-1 text-xs">
            <p className="flex flex-wrap items-center gap-x-3 gap-y-1">
              {item.article_id ? (
                <Link href={`/admin/articles/${item.article_id}`} className="font-bold text-brand hover:underline">
                  Open written story →
                </Link>
              ) : (
                <span className="text-muted">Story was deleted</span>
              )}
              {typeof r?.overlap === "number" && <OverlapBadge overlap={r.overlap} flagged={r.flagged} />}
              {r?.sources && <span className="text-muted">{r.sources.length} sources used</span>}
              <span className="text-muted">written {adminDate(item.processed_at)}</span>
            </p>
            {r?.flagged && (
              <p className="text-red-600">Too close to a source even after a rewrite — saved as a draft, edit it before submitting.</p>
            )}
          </div>
        )}
      </div>
      {item.image_url && (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={item.image_url} alt="" loading="lazy" referrerPolicy="no-referrer" className="hidden h-20 w-32 shrink-0 rounded-md object-cover sm:block" />
      )}
    </li>
  );
}
