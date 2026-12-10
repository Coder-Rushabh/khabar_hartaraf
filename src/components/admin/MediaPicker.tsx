"use client";

import { useEffect, useState } from "react";
import type { MediaItem } from "@/lib/types";
import { searchLibrary } from "./media";
import { MediaUploader } from "./MediaUploader";
import { inputCls } from "./forms";

/** Modal: search old images or upload a new one, then pick it. */
export function MediaPicker({
  open,
  onClose,
  onPick,
  defaultAspect,
}: {
  open: boolean;
  onClose: () => void;
  onPick: (m: MediaItem) => void;
  defaultAspect?: number | null;
}) {
  const [tab, setTab] = useState<"library" | "upload">("library");
  const [q, setQ] = useState("");
  const [items, setItems] = useState<MediaItem[]>([]);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (!open || tab !== "library") return;
    let cancelled = false;
    const t = setTimeout(() => {
      setLoading(true);
      searchLibrary(q).then((r) => {
        if (!cancelled) {
          setItems(r);
          setLoading(false);
        }
      });
    }, 250);
    return () => {
      cancelled = true;
      clearTimeout(t);
    };
  }, [open, q, tab]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [open, onClose]);

  if (!open) return null;
  const choose = (m: MediaItem) => {
    onPick(m);
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 grid place-items-center bg-black/50 p-3" role="dialog" aria-modal="true" aria-label="Media library">
      <div className="flex max-h-[92vh] w-full max-w-5xl flex-col overflow-hidden rounded-xl bg-surface shadow-2xl">
        <div className="flex items-center justify-between gap-3 border-b border-line px-4 py-3">
          <div className="flex gap-1">
            {(["library", "upload"] as const).map((t) => (
              <button
                key={t}
                type="button"
                onClick={() => setTab(t)}
                className={`rounded-md px-3 py-1.5 text-sm font-semibold ${tab === t ? "bg-brand text-white" : "hover:bg-page"}`}
              >
                {t === "library" ? "Media library" : "Upload new"}
              </button>
            ))}
          </div>
          <button type="button" onClick={onClose} aria-label="Close" className="grid size-10 place-items-center rounded-md text-2xl hover:bg-page">×</button>
        </div>
        <div className="overflow-y-auto p-4">
          {tab === "upload" ? (
            <MediaUploader onDone={choose} defaultAspect={defaultAspect} />
          ) : (
            <>
              <input aria-label="Search images" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search by alt text, caption, credit or file name…" className={inputCls} autoFocus />
              {loading && <p className="mt-4 text-sm text-muted">Searching…</p>}
              {!loading && items.length === 0 && <p className="mt-6 text-center text-sm text-muted">No images found. Upload one in “Upload new”.</p>}
              <ul className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
                {items.map((m) => (
                  <li key={m.id}>
                    <button type="button" onClick={() => choose(m)} className="group block w-full text-left">
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img src={m.url} alt={m.alt ?? ""} className="aspect-video w-full rounded-md object-cover ring-brand group-hover:ring-2" loading="lazy" />
                      <span className="mt-1 line-clamp-1 text-xs">{m.alt || m.file_name}</span>
                      <span className="text-[11px] text-muted">{m.width}×{m.height}</span>
                    </button>
                  </li>
                ))}
              </ul>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
