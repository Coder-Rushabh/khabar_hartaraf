"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { requestAvif } from "@/components/admin/media";

const kb = (n: number) => `${Math.max(1, Math.round(n / 1024))} KB`;

/** Converts every listed image one after another (2 at a time), with progress. */
export function AvifBulk({ pending, total }: { pending: string[]; total: number }) {
  const router = useRouter();
  const [running, setRunning] = useState(false);
  const [done, setDone] = useState(0);
  const [stats, setStats] = useState({ converted: 0, skipped: 0, failed: 0, saved: 0 });
  const [lastError, setLastError] = useState("");

  async function run() {
    setRunning(true);
    setDone(0);
    setLastError("");
    const s = { converted: 0, skipped: 0, failed: 0, saved: 0 };
    const queue = [...pending];
    const worker = async () => {
      for (let id = queue.shift(); id; id = queue.shift()) {
        const r = await requestAvif(id, { force: true }); // listed = missing or made with old settings
        if (r.status === "converted") {
          s.converted++;
          s.saved += Math.max(0, r.sourceBytes - r.avifBytes);
        } else if (r.status === "skipped") s.skipped++;
        else {
          s.failed++;
          setLastError(r.error);
        }
        setStats({ ...s });
        setDone((d) => d + 1);
      }
    };
    await Promise.all([worker(), worker()]);
    setRunning(false);
    router.refresh();
  }

  const converted = total - pending.length;
  return (
    <div className="space-y-2">
      <p className="text-sm">
        <b>{converted}</b> of <b>{total}</b> images have AVIF copies with the current settings.
      </p>
      {pending.length > 0 && (
        <button
          type="button"
          onClick={run}
          disabled={running}
          className="inline-flex min-h-10 items-center rounded-md bg-brand px-4 text-sm font-bold text-white hover:bg-brand-dark disabled:opacity-60"
        >
          {running ? `Converting… ${done}/${pending.length}` : `Convert ${pending.length} image${pending.length === 1 ? "" : "s"} to AVIF`}
        </button>
      )}
      {running && (
        <div className="h-2 overflow-hidden rounded-full bg-line" role="progressbar" aria-valuemin={0} aria-valuemax={pending.length} aria-valuenow={done}>
          <div className="h-full bg-brand transition-[width]" style={{ width: `${(done / Math.max(1, pending.length)) * 100}%` }} />
        </div>
      )}
      {done > 0 && (
        <p className="text-xs text-muted" role="status">
          {stats.converted} converted{stats.saved > 0 && ` (saved ${kb(stats.saved)})`} · {stats.skipped} skipped · {stats.failed} failed
          {lastError && <span className="block text-red-600">Last error: {lastError}</span>}
        </p>
      )}
    </div>
  );
}

/** Per-image AVIF status + manual convert / re-convert. */
export function AvifItem({
  id,
  variant,
  current,
}: {
  id: string;
  variant: { source_bytes: number | null; avif_bytes: number | null; quality: number; effort: number } | null;
  current: boolean;
}) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState("");

  async function convert() {
    setBusy(true);
    setMsg("");
    const r = await requestAvif(id, { force: true });
    setBusy(false);
    if (r.status === "failed") setMsg(r.error);
    else if (r.status === "skipped") setMsg(r.reason);
    else router.refresh();
  }

  const saved =
    variant?.source_bytes && variant.avif_bytes ? Math.round((1 - variant.avif_bytes / variant.source_bytes) * 100) : null;
  return (
    <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
      {variant ? (
        <span className={current ? "font-semibold text-green-700 dark:text-green-400" : "font-semibold text-amber-600"}>
          AVIF {variant.avif_bytes ? kb(variant.avif_bytes) : ""}
          {saved !== null && saved > 0 && ` (−${saved}%)`}
          {!current && " · old settings"}
        </span>
      ) : (
        <span className="text-muted">No AVIF copy yet</span>
      )}
      <button type="button" onClick={convert} disabled={busy} className="font-semibold text-brand hover:underline disabled:opacity-60">
        {busy ? "Converting…" : variant ? "Re-convert" : "Convert to AVIF"}
      </button>
      {msg && <span className="w-full text-muted" role="status">{msg}</span>}
    </div>
  );
}
