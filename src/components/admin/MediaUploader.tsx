"use client";

import { useEffect, useRef, useState } from "react";
import type { MediaItem } from "@/lib/types";
import { registerPlaceholder } from "@/app/admin/actions";
import { slugify } from "@/lib/utils";
import {
  DISCOVER_MIN_WIDTH,
  MAX_WIDTH,
  cropRect,
  discardUpload,
  loadImage,
  mediaPath,
  recordMedia,
  requestAvif,
  renderCropped,
  startUpload,
  type Crop,
  type Upload,
} from "./media";
import { inputCls, labelCls } from "./forms";

const ASPECTS: { label: string; value: number | null }[] = [
  { label: "16:9 (story)", value: 16 / 9 },
  { label: "4:3", value: 4 / 3 },
  { label: "1:1 (square)", value: 1 },
  { label: "9:16 (vertical)", value: 9 / 16 },
  { label: "Original", value: null },
];

type Ready = { upload: Upload; width: number; height: number; bytes: number };
type Early = { key: string; ready: Promise<Ready>; cancel: () => void };
type Progress = { key: string; p: number; bytes: number; state: "uploading" | "done" | "error"; error?: string };

/** The upload depends on the crop and on the alt text (it names the file). */
const keyFor = (crop: Crop, alt: string) => `${JSON.stringify(crop)}|${slugify(alt.trim(), 60)}`;
const isAbort = (e: unknown) => (e as Error)?.name === "AbortError";
const kb = (n: number) => `${Math.max(1, Math.round(n / 1024))} KB`;

/**
 * Choose → crop → describe → save. Calls onDone with the new library item.
 *
 * Early upload (like Instagram posting while you write the caption): once the
 * crop is set and the alt text has been stable for a moment, the image is
 * encoded and uploaded in the background with real progress. "Save" then only
 * records it, so it feels instant. Changing the crop or alt text afterwards
 * uploads again; cancelling deletes the early upload.
 */
export function MediaUploader({ onDone, defaultAspect = 16 / 9 }: { onDone: (m: MediaItem) => void; defaultAspect?: number | null }) {
  const [file, setFile] = useState<File | null>(null);
  const [img, setImg] = useState<HTMLImageElement | null>(null);
  const [crop, setCrop] = useState<Crop>({ aspect: defaultAspect, zoom: 1, x: 0.5, y: 0.5 });
  const [alt, setAlt] = useState("");
  const [caption, setCaption] = useState("");
  const [credit, setCredit] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [progress, setProgress] = useState<Progress | null>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const early = useRef<Early | null>(null);

  async function pick(f: File | undefined) {
    setError("");
    if (!f) return;
    // Same list the storage bucket enforces (the upload itself is re-encoded to WebP).
    if (!["image/jpeg", "image/png", "image/webp", "image/gif", "image/avif"].includes(f.type)) {
      return setError("Please choose a JPG, PNG, WebP, GIF or AVIF image.");
    }
    if (f.size > 20 * 1024 * 1024) return setError("Image must be smaller than 20 MB.");
    try {
      setImg(await loadImage(f));
      setFile(f);
    } catch (e) {
      setError((e as Error).message);
    }
  }

  // Live crop preview
  useEffect(() => {
    if (!img || !canvas.current) return;
    const { sx, sy, sw, sh } = cropRect(img, crop);
    const c = canvas.current;
    const w = 480;
    c.width = w;
    c.height = Math.round((w * sh) / sw);
    c.getContext("2d")!.drawImage(img, sx, sy, sw, sh, 0, 0, c.width, c.height);
  }, [img, crop]);

  /** Encode + upload for this crop/alt, replacing any earlier upload. */
  function begin(image: HTMLImageElement, f: File, c: Crop, altText: string): Promise<Ready> {
    const key = keyFor(c, altText);
    early.current?.cancel();
    let cancelled = false;
    let upload: Upload | undefined;
    const ready = (async () => {
      const { blob, width, height } = await renderCropped(image, c);
      if (cancelled) throw new DOMException("cancelled", "AbortError");
      setProgress({ key, p: 0, bytes: blob.size, state: "uploading" });
      upload = await startUpload(blob, mediaPath(altText.trim(), f.name), (p) =>
        setProgress((cur) => (cur?.key === key ? { ...cur, p } : cur)),
      );
      if (cancelled) upload.abort();
      await upload.done;
      setProgress((cur) => (cur?.key === key ? { ...cur, p: 1, state: "done" } : cur));
      return { upload, width, height, bytes: blob.size };
    })();
    const entry: Early = {
      key,
      ready,
      cancel: () => {
        cancelled = true;
        upload?.abort();
        ready.then((r) => discardUpload(r.upload.path)).catch(() => {});
      },
    };
    ready.catch((e) => {
      if (isAbort(e)) return;
      if (early.current === entry) early.current = null; // allow a retry
      setProgress((cur) => (cur?.key === key ? { ...cur, state: "error", error: (e as Error).message } : cur));
    });
    early.current = entry;
    return ready;
  }

  // Start uploading early: once the alt text is written and nothing changed for 0.9s.
  useEffect(() => {
    if (!img || !file || alt.trim().length < 5) return;
    if (early.current?.key === keyFor(crop, alt)) return;
    const t = setTimeout(() => begin(img, file, crop, alt), 900);
    return () => clearTimeout(t);
  }, [img, file, crop, alt]);

  // Closing the uploader without saving removes the early upload.
  useEffect(() => () => early.current?.cancel(), []);

  const outWidth = img ? Math.round(Math.min(MAX_WIDTH, cropRect(img, crop).sw)) : 0;
  const currentKey = keyFor(crop, alt);
  const live = progress?.key === currentKey ? progress : null;

  function reset() {
    setFile(null);
    setImg(null);
    setAlt("");
    setCaption("");
    setCredit("");
    setProgress(null);
  }

  async function upload() {
    if (!img || !file) return;
    if (alt.trim().length < 5) return setError("Please describe the image (alt text) — it is needed for accessibility and Google.");
    setBusy(true);
    setError("");
    try {
      const ready = early.current?.key === currentKey ? early.current.ready : begin(img, file, crop, alt);
      const r = await ready;
      const item = await recordMedia(r.upload, {
        fileName: file.name,
        alt: alt.trim(),
        caption,
        credit,
        width: r.width,
        height: r.height,
        bytes: r.bytes,
      });
      early.current = null; // saved: keep the file
      registerPlaceholder(item.url).catch(() => {}); // blurred preview, in the background
      void requestAvif(item.id, { auto: true }); // AVIF copies, in the background (never blocks publishing)
      reset();
      onDone(item);
    } catch (e) {
      if (!isAbort(e)) setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  }

  function cancel() {
    early.current?.cancel();
    early.current = null;
    reset();
  }

  if (!img) {
    return (
      <div>
        <label className="flex min-h-40 cursor-pointer flex-col items-center justify-center gap-2 rounded-lg border-2 border-dashed border-line bg-page p-6 text-center hover:border-brand">
          <span className="text-3xl" aria-hidden>🖼</span>
          <span className="font-semibold">Choose an image to upload</span>
          <span className="text-xs text-muted">JPG, PNG, WebP, GIF or AVIF · it will be cropped, resized to max {MAX_WIDTH}px and saved as WebP</span>
          <input type="file" accept="image/jpeg,image/png,image/webp,image/gif,image/avif" hidden onChange={(e) => pick(e.target.files?.[0])} />
        </label>
        {error && <p className="mt-2 text-sm text-red-600">{error}</p>}
      </div>
    );
  }

  return (
    <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_320px]">
      <div>
        <canvas ref={canvas} className="w-full rounded-md bg-page" />
        <p className="tabular mt-2 text-xs text-muted">
          Output: {outWidth}px wide · original {img.naturalWidth}×{img.naturalHeight}
        </p>
        {outWidth < DISCOVER_MIN_WIDTH && (
          <p className="mt-1 text-xs font-semibold text-amber-700 dark:text-amber-300">
            Under {DISCOVER_MIN_WIDTH}px wide — Google Discover may not show it large. Use a bigger photo or zoom out.
          </p>
        )}
        <UploadStatus live={live} hasAlt={alt.trim().length >= 5} stale={!!progress && !live} />
      </div>
      <div className="space-y-3">
        <div>
          <span className={labelCls}>Crop</span>
          <div className="flex flex-wrap gap-1.5">
            {ASPECTS.map((a) => (
              <button
                key={a.label}
                type="button"
                onClick={() => setCrop((c) => ({ ...c, aspect: a.value }))}
                className={`rounded-md border px-2 py-1 text-xs font-semibold ${crop.aspect === a.value ? "border-brand bg-brand text-white" : "border-line"}`}
              >
                {a.label}
              </button>
            ))}
          </div>
        </div>
        {(
          [
            ["Zoom", "zoom", 1, 3, 0.05],
            ["Left ↔ right", "x", 0, 1, 0.01],
            ["Top ↕ bottom", "y", 0, 1, 0.01],
          ] as const
        ).map(([label, key, min, max, step]) => (
          <label key={key} className="block text-sm">
            <span className="mb-1 block font-semibold">{label}</span>
            <input
              type="range"
              min={min}
              max={max}
              step={step}
              value={crop[key]}
              onChange={(e) => setCrop((c) => ({ ...c, [key]: Number(e.target.value) }))}
              className="w-full accent-[var(--brand)]"
            />
          </label>
        ))}
        <div>
          <label className={labelCls} htmlFor="m-alt">Alt text (describe the image) *</label>
          <input id="m-alt" lang="hi" value={alt} onChange={(e) => setAlt(e.target.value)} className={inputCls} placeholder="e.g. दिल्ली में बारिश के बाद जाम" />
        </div>
        <input lang="hi" value={caption} onChange={(e) => setCaption(e.target.value)} className={inputCls} placeholder="Caption (optional)" aria-label="Caption" />
        <input value={credit} onChange={(e) => setCredit(e.target.value)} className={inputCls} placeholder="Credit, e.g. PTI / own photo" aria-label="Credit" />
        {error && <p className="text-sm text-red-600">{error}</p>}
        <div className="flex gap-2">
          <button type="button" disabled={busy} onClick={upload} className="tabular min-h-10 flex-1 rounded-md bg-brand px-4 font-bold text-white disabled:opacity-60">
            {busy
              ? live?.state === "uploading"
                ? `Uploading ${Math.round(live.p * 100)}%…`
                : "Saving…"
              : live?.state === "done"
                ? "Save to library"
                : "Upload"}
          </button>
          <button type="button" onClick={cancel} className="min-h-10 rounded-md border border-line px-4 font-semibold">
            Cancel
          </button>
        </div>
      </div>
    </div>
  );
}

/** Shows the work being done (bytes moving) instead of a spinner. */
function UploadStatus({ live, hasAlt, stale }: { live: Progress | null; hasAlt: boolean; stale: boolean }) {
  if (!live) {
    return (
      <p className="mt-1 text-xs text-muted">
        {stale
          ? "Crop or alt text changed — the image will upload again in a moment."
          : hasAlt
            ? "Preparing upload…"
            : "Uploading starts as soon as you describe the image (alt text), while you fill in the rest."}
      </p>
    );
  }
  const pct = Math.round(live.p * 100);
  return (
    <div className="mt-2" aria-live="polite">
      <div
        className="h-1.5 overflow-hidden rounded-full bg-line"
        role="progressbar"
        aria-valuenow={pct}
        aria-valuemin={0}
        aria-valuemax={100}
        aria-label="Upload progress"
      >
        <div
          className={`h-full origin-left rounded-full transition-transform duration-200 ${live.state === "error" ? "bg-red-600" : live.state === "done" ? "bg-green-600" : "bg-brand"}`}
          style={{ transform: `scaleX(${live.state === "error" ? 1 : Math.max(0.02, live.p)})` }}
        />
      </div>
      <p className={`tabular mt-1 text-xs ${live.state === "error" ? "text-red-600" : "text-muted"}`}>
        {live.state === "error"
          ? `${live.error} — press Upload to try again.`
          : live.state === "done"
            ? `✓ Uploaded (${kb(live.bytes)} WebP). Add a caption and credit, then save.`
            : `Uploading ${pct}% · ${kb(live.bytes * live.p)} of ${kb(live.bytes)}`}
      </p>
    </div>
  );
}
