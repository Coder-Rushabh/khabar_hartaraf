import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { canOptimize } from "./utils";

/**
 * AVIF image converter.
 *
 * Makes AVIF copies of an image already in the "news-media" bucket at a few
 * responsive widths (never wider than the original) and records them in
 * news_image_variants, keyed by the original URL. The original (WebP/JPEG/PNG)
 * is never touched: it stays as the fallback for browsers without AVIF and as
 * the og:image / Google Discover image.
 *
 * Copies sit next to the original with the same descriptive name:
 *   2026/12/delhi-rain-traffic-1a2b3c.webp
 *   2026/12/delhi-rain-traffic-1a2b3c-828w.avif …
 */

/** Widths of the stored AVIF copies: phone, large phone/tablet, desktop column, full size. */
export const AVIF_WIDTHS = [480, 828, 1200, 1600] as const;

export type AvifSettings = { enabled: boolean; quality: number; effort: number };
export const AVIF_DEFAULTS: AvifSettings = { enabled: true, quality: 55, effort: 4 };

export type AvifCopy = { w: number; url: string; path: string; bytes: number };
export type AvifResult =
  | { status: "converted"; copies: AvifCopy[]; sourceBytes: number; avifBytes: number }
  | { status: "skipped"; reason: string }
  | { status: "failed"; error: string };

const MAX_SOURCE_BYTES = 15 * 1024 * 1024;
const BUCKET = "news-media";

export async function getAvifSettings(supabase: SupabaseClient): Promise<AvifSettings & { saved: boolean }> {
  const { data, error } = await supabase
    .from("news_site_settings")
    .select("avif_enabled,avif_quality,avif_effort")
    .eq("id", 1)
    .maybeSingle();
  if (error || !data) return { ...AVIF_DEFAULTS, saved: false }; // migration not run yet
  return {
    enabled: data.avif_enabled ?? AVIF_DEFAULTS.enabled,
    quality: clamp(data.avif_quality ?? AVIF_DEFAULTS.quality, 30, 90),
    effort: clamp(data.avif_effort ?? AVIF_DEFAULTS.effort, 0, 9),
    saved: true,
  };
}

const clamp = (n: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, Math.round(n)));

/** Storage path of the original, from its public URL (only for our own bucket). */
export function storagePathOf(url: string): string | null {
  const m = url.match(/\/storage\/v1\/object\/public\/news-media\/(.+)$/);
  return m ? decodeURIComponent(m[1].split("?")[0]) : null;
}

/** "a/b/name.webp" → "a/b/name-828w.avif" */
export function avifPath(path: string, width: number) {
  return `${path.replace(/\.[a-z0-9]+$/i, "")}-${width}w.avif`;
}

/**
 * Convert one image. Skips it when copies made with the same settings already
 * exist (unless `force`), so re-running is cheap and never duplicates files.
 */
export async function convertToAvif(
  supabase: SupabaseClient,
  url: string,
  settings: AvifSettings,
  opts: { force?: boolean } = {},
): Promise<AvifResult> {
  // Only our own storage: the server never fetches arbitrary URLs.
  const path = storagePathOf(url);
  if (!path || !canOptimize(url)) return { status: "skipped", reason: "Not an image in the media library." };
  if (/\.(avif|gif|svg)$/i.test(path)) return { status: "skipped", reason: "Already AVIF, or an animated/vector image." };

  const { data: existing, error: lookupError } = await supabase
    .from("news_image_variants")
    .select("quality,effort,avif")
    .eq("url", url)
    .maybeSingle();
  if (lookupError) return { status: "failed", error: "Run the database update supabase/migrations/20261207000000_avif_and_tags.sql first." };
  if (
    existing &&
    !opts.force &&
    existing.quality === settings.quality &&
    existing.effort === settings.effort &&
    Array.isArray(existing.avif) &&
    existing.avif.length > 0
  ) {
    return { status: "skipped", reason: "Already converted with these settings." };
  }

  let input: Buffer;
  try {
    const res = await fetch(url, { signal: AbortSignal.timeout(15_000), cache: "no-store" });
    if (!res.ok) return { status: "failed", error: `Could not download the original (${res.status}).` };
    input = Buffer.from(await res.arrayBuffer());
  } catch {
    return { status: "failed", error: "Could not download the original." };
  }
  if (input.byteLength > MAX_SOURCE_BYTES) return { status: "failed", error: "Original is too large to convert." };

  const { default: sharp } = await import("sharp");
  let width: number;
  try {
    const meta = await sharp(input, { limitInputPixels: 50_000_000 }).metadata();
    if (!meta.width || !meta.height) throw new Error();
    if ((meta.pages ?? 1) > 1) return { status: "skipped", reason: "Animated images are kept as they are." };
    // Same orientation sharp's .rotate() will apply below.
    width = (meta.orientation ?? 1) >= 5 ? meta.height : meta.width;
  } catch {
    return { status: "failed", error: "Could not read the original image." };
  }

  // Each width once, never upscaled; the original width is always included.
  const widths = [...new Set([...AVIF_WIDTHS.filter((w) => w < width), Math.min(width, AVIF_WIDTHS.at(-1)!)])];

  const copies: AvifCopy[] = [];
  try {
    for (const w of widths) {
      const out = await sharp(input, { limitInputPixels: 50_000_000 })
        .rotate()
        .resize({ width: w, withoutEnlargement: true }) // keeps the aspect ratio
        .avif({ quality: settings.quality, effort: settings.effort, chromaSubsampling: "4:2:0" })
        .toBuffer();
      const p = avifPath(path, w);
      const { error } = await supabase.storage.from(BUCKET).upload(p, out, {
        contentType: "image/avif",
        cacheControl: "31536000",
        upsert: true,
      });
      if (error) throw new Error(error.message);
      copies.push({ w, path: p, bytes: out.byteLength, url: supabase.storage.from(BUCKET).getPublicUrl(p).data.publicUrl });
    }
  } catch (e) {
    if (copies.length) await supabase.storage.from(BUCKET).remove(copies.map((c) => c.path)).catch(() => {});
    return { status: "failed", error: e instanceof Error ? e.message : "Conversion failed." };
  }

  // Copies from older settings at widths no longer made: remove them.
  const stale = ((existing?.avif as AvifCopy[] | undefined) ?? []).filter((c) => !copies.some((n) => n.path === c.path));
  if (stale.length) await supabase.storage.from(BUCKET).remove(stale.map((c) => c.path)).catch(() => {});

  const avifBytes = copies.at(-1)!.bytes;
  const { error } = await supabase.from("news_image_variants").upsert({
    url,
    avif: copies,
    quality: settings.quality,
    effort: settings.effort,
    source_bytes: input.byteLength,
    avif_bytes: avifBytes,
    updated_at: new Date().toISOString(),
  });
  if (error) return { status: "failed", error: error.message };
  return { status: "converted", copies, sourceBytes: input.byteLength, avifBytes };
}

/** Delete an image's AVIF copies (when the original is deleted). Never throws. */
export async function removeAvif(supabase: SupabaseClient, url: string) {
  try {
    const { data } = await supabase.from("news_image_variants").select("avif").eq("url", url).maybeSingle();
    const copies = (data?.avif as AvifCopy[] | undefined) ?? [];
    if (copies.length) await supabase.storage.from(BUCKET).remove(copies.map((c) => c.path));
    await supabase.from("news_image_variants").delete().eq("url", url);
  } catch {
    /* table missing or already gone */
  }
}

/** `srcset` for stored AVIF copies: "url 480w, url 828w, …". */
export function avifSrcset(copies: AvifCopy[] | null | undefined) {
  return (copies ?? []).map((c) => `${c.url} ${c.w}w`).join(", ");
}
