"use client";

import { getBrowserClient } from "@/lib/supabase/browser";
import type { MediaItem } from "@/lib/types";
import { slugify } from "@/lib/utils";

export const MAX_WIDTH = 1600; // long edge after auto-resize
export const DISCOVER_MIN_WIDTH = 1200; // Google Discover large images

export type Crop = { aspect: number | null; zoom: number; x: number; y: number }; // x/y: 0–1 focus point

export function loadImage(file: File): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error("Could not read that image."));
    img.src = url;
  });
}

/** Source rectangle for a crop (aspect + zoom + focus point). */
export function cropRect(img: { naturalWidth: number; naturalHeight: number }, crop: Crop) {
  const W = img.naturalWidth;
  const H = img.naturalHeight;
  const aspect = crop.aspect ?? W / H;
  let w = W;
  let h = W / aspect;
  if (h > H) {
    h = H;
    w = H * aspect;
  }
  w /= crop.zoom;
  h /= crop.zoom;
  const sx = Math.min(Math.max(0, crop.x * W - w / 2), W - w);
  const sy = Math.min(Math.max(0, crop.y * H - h / 2), H - h);
  return { sx, sy, sw: w, sh: h };
}

/** Crop + auto-resize to MAX_WIDTH and encode as WebP. */
export async function renderCropped(img: HTMLImageElement, crop: Crop) {
  const { sx, sy, sw, sh } = cropRect(img, crop);
  const scale = Math.min(1, MAX_WIDTH / sw);
  const width = Math.round(sw * scale);
  const height = Math.round(sh * scale);
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext("2d")!;
  ctx.imageSmoothingQuality = "high";
  ctx.drawImage(img, sx, sy, sw, sh, 0, 0, width, height);
  const blob = await new Promise<Blob>((resolve, reject) =>
    canvas.toBlob((b) => (b ? resolve(b) : reject(new Error("Could not process the image."))), "image/webp", 0.82),
  );
  return { blob, width, height };
}

/** Upload a processed image to the "news-media" bucket and record it in the library. */
export async function saveToLibrary(
  blob: Blob,
  meta: { fileName: string; alt: string; caption?: string; credit?: string; width: number; height: number },
): Promise<MediaItem> {
  const supabase = getBrowserClient();
  if (!supabase) throw new Error("Supabase is not configured.");
  // Year/month folder in IST (not the browser's timezone): "2026-11-30T…" → 2026/11
  const ist = new Date(Date.now() + 330 * 60_000).toISOString();
  // Descriptive file names help image SEO: /2026/11/delhi-rain-traffic-1a2b3c.webp
  const base = slugify(meta.alt || meta.fileName.replace(/\.[^.]+$/, ""), 60) || "image";
  const path = `${ist.slice(0, 4)}/${ist.slice(5, 7)}/${base}-${crypto.randomUUID().slice(0, 6)}.webp`;
  const { error } = await supabase.storage.from("news-media").upload(path, blob, { cacheControl: "31536000", contentType: "image/webp" });
  if (error) throw new Error(error.message);
  const url = supabase.storage.from("news-media").getPublicUrl(path).data.publicUrl;
  const { data: user } = await supabase.auth.getUser();
  const { data, error: dbError } = await supabase
    .from("news_media")
    .insert({
      url,
      path,
      file_name: meta.fileName,
      alt: meta.alt || null,
      caption: meta.caption || null,
      credit: meta.credit || null,
      width: meta.width,
      height: meta.height,
      bytes: blob.size,
      created_by: user.user?.id ?? null,
    })
    .select("*")
    .single();
  if (dbError) throw new Error(dbError.message);
  return data as MediaItem;
}

export async function searchLibrary(q: string, limit = 48): Promise<MediaItem[]> {
  const supabase = getBrowserClient();
  if (!supabase) return [];
  let req = supabase.from("news_media").select("*").order("created_at", { ascending: false }).limit(limit);
  const term = q.trim().replace(/[%_,()]/g, " ");
  if (term) req = req.or(`alt.ilike.%${term}%,caption.ilike.%${term}%,file_name.ilike.%${term}%,credit.ilike.%${term}%`);
  const { data } = await req;
  return (data as MediaItem[] | null) ?? [];
}
