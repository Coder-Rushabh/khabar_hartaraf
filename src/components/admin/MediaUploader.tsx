"use client";

import { useEffect, useRef, useState } from "react";
import type { MediaItem } from "@/lib/types";
import { DISCOVER_MIN_WIDTH, MAX_WIDTH, cropRect, loadImage, renderCropped, saveToLibrary, type Crop } from "./media";
import { inputCls, labelCls } from "./forms";

const ASPECTS: { label: string; value: number | null }[] = [
  { label: "16:9 (story)", value: 16 / 9 },
  { label: "4:3", value: 4 / 3 },
  { label: "1:1 (square)", value: 1 },
  { label: "9:16 (vertical)", value: 9 / 16 },
  { label: "Original", value: null },
];

/** Choose → crop → resize → describe → upload. Calls onDone with the new library item. */
export function MediaUploader({ onDone, defaultAspect = 16 / 9 }: { onDone: (m: MediaItem) => void; defaultAspect?: number | null }) {
  const [file, setFile] = useState<File | null>(null);
  const [img, setImg] = useState<HTMLImageElement | null>(null);
  const [crop, setCrop] = useState<Crop>({ aspect: defaultAspect, zoom: 1, x: 0.5, y: 0.5 });
  const [alt, setAlt] = useState("");
  const [caption, setCaption] = useState("");
  const [credit, setCredit] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const canvas = useRef<HTMLCanvasElement>(null);

  async function pick(f: File | undefined) {
    setError("");
    if (!f) return;
    if (!f.type.startsWith("image/")) return setError("Please choose an image file.");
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

  const outWidth = img ? Math.round(Math.min(MAX_WIDTH, cropRect(img, crop).sw)) : 0;

  async function upload() {
    if (!img || !file) return;
    if (alt.trim().length < 5) return setError("Please describe the image (alt text) — it is needed for accessibility and Google.");
    setBusy(true);
    setError("");
    try {
      const { blob, width, height } = await renderCropped(img, crop);
      const item = await saveToLibrary(blob, { fileName: file.name, alt: alt.trim(), caption, credit, width, height });
      onDone(item);
      setFile(null);
      setImg(null);
      setAlt("");
      setCaption("");
      setCredit("");
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  }

  if (!img) {
    return (
      <div>
        <label className="flex min-h-40 cursor-pointer flex-col items-center justify-center gap-2 rounded-lg border-2 border-dashed border-line bg-page p-6 text-center hover:border-brand">
          <span className="text-3xl" aria-hidden>🖼</span>
          <span className="font-semibold">Choose an image to upload</span>
          <span className="text-xs text-muted">JPG, PNG or WebP · it will be cropped, resized to max {MAX_WIDTH}px and saved as WebP</span>
          <input type="file" accept="image/*" hidden onChange={(e) => pick(e.target.files?.[0])} />
        </label>
        {error && <p className="mt-2 text-sm text-red-600">{error}</p>}
      </div>
    );
  }

  return (
    <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_320px]">
      <div>
        <canvas ref={canvas} className="w-full rounded-md bg-page" />
        <p className="mt-2 text-xs text-muted">
          Output: {outWidth}px wide · original {img.naturalWidth}×{img.naturalHeight}
        </p>
        {outWidth < DISCOVER_MIN_WIDTH && (
          <p className="mt-1 text-xs font-semibold text-amber-700 dark:text-amber-300">
            Under {DISCOVER_MIN_WIDTH}px wide — Google Discover may not show it large. Use a bigger photo or zoom out.
          </p>
        )}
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
          <button type="button" disabled={busy} onClick={upload} className="min-h-10 flex-1 rounded-md bg-brand px-4 font-bold text-white disabled:opacity-60">
            {busy ? "Uploading…" : "Upload"}
          </button>
          <button type="button" onClick={() => { setImg(null); setFile(null); }} className="min-h-10 rounded-md border border-line px-4 font-semibold">
            Cancel
          </button>
        </div>
      </div>
    </div>
  );
}
