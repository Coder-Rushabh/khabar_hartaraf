"use client";

import { getBrowserClient } from "@/lib/supabase/browser";
import type { MediaItem } from "@/lib/types";
import { slugify } from "@/lib/utils";
import { getSupabaseEnv } from "@/lib/supabase/env";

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

function canvasBlob(canvas: HTMLCanvasElement, type: string, quality: number) {
  return new Promise<Blob>((resolve, reject) =>
    canvas.toBlob((b) => (b ? resolve(b) : reject(new Error("Could not process the image."))), type, quality),
  );
}

/** Server-side WebP encode (sharp) for browsers that can't encode WebP themselves. */
async function webpOnServer(canvas: HTMLCanvasElement) {
  const jpeg = await canvasBlob(canvas, "image/jpeg", 0.92); // every browser can encode JPEG
  const res = await fetch("/api/admin/to-webp", { method: "POST", body: jpeg, headers: { "Content-Type": "image/jpeg" } });
  if (!res.ok) throw new Error((await res.text().catch(() => "")) || `Could not convert the image to WebP (${res.status}).`);
  const blob = await res.blob();
  return {
    blob: blob.type === "image/webp" ? blob : new Blob([blob], { type: "image/webp" }),
    width: Number(res.headers.get("X-Image-Width")) || canvas.width,
    height: Number(res.headers.get("X-Image-Height")) || canvas.height,
  };
}

/**
 * Crop + auto-resize to MAX_WIDTH and encode as WebP — whatever the source
 * format (JPG, PNG, GIF, AVIF, WebP). Browsers that can't encode WebP from a
 * canvas (Safari silently returns PNG) are converted on the server instead,
 * so the stored file is always a real WebP.
 */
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
  const blob = await canvasBlob(canvas, "image/webp", 0.82);
  if (blob.type === "image/webp") return { blob, width, height };
  return webpOnServer(canvas);
}

/** Year/month folder in IST + a descriptive name: 2026/11/delhi-rain-traffic-1a2b3c.webp (helps image SEO). */
export function mediaPath(alt: string, fileName: string) {
  const ist = new Date(Date.now() + 330 * 60_000).toISOString(); // "2026-11-30T…" → 2026/11
  const base = slugify(alt || fileName.replace(/\.[^.]+$/, ""), 60) || "image";
  return `${ist.slice(0, 4)}/${ist.slice(5, 7)}/${base}-${crypto.randomUUID().slice(0, 6)}.webp`;
}

export type Upload = {
  path: string;
  url: string;
  /** Resolves when the bytes are stored. */
  done: Promise<void>;
  abort: () => void;
};

/**
 * Upload to the "news-media" bucket with real progress (XHR, which fetch
 * can't report). Starts immediately; `onProgress` gets 0–1.
 */
export async function startUpload(blob: Blob, path: string, onProgress: (p: number) => void): Promise<Upload> {
  const env = getSupabaseEnv();
  const supabase = getBrowserClient();
  if (!env || !supabase) throw new Error("Supabase is not configured.");
  const { data } = await supabase.auth.getSession();
  const token = data.session?.access_token;
  if (!token) throw new Error("Your session has expired. Please log in again.");

  const xhr = new XMLHttpRequest();
  const done = new Promise<void>((resolve, reject) => {
    xhr.upload.onprogress = (e) => e.lengthComputable && onProgress(e.loaded / e.total);
    xhr.onload = () => {
      if (xhr.status >= 200 && xhr.status < 300) {
        onProgress(1);
        return resolve();
      }
      let msg = `Upload failed (${xhr.status})`;
      try {
        msg = JSON.parse(xhr.responseText).message ?? msg;
      } catch {}
      reject(new Error(msg));
    };
    xhr.onerror = () => reject(new Error("Network error while uploading. Check your connection and try again."));
    xhr.onabort = () => reject(new DOMException("Upload cancelled", "AbortError"));
  });
  xhr.open("POST", `${env.url}/storage/v1/object/news-media/${path}`);
  xhr.setRequestHeader("Authorization", `Bearer ${token}`);
  xhr.setRequestHeader("apikey", env.key);
  xhr.setRequestHeader("Content-Type", "image/webp");
  xhr.setRequestHeader("cache-control", "max-age=31536000");
  xhr.send(blob);

  const url = supabase.storage.from("news-media").getPublicUrl(path).data.publicUrl;
  return { path, url, done, abort: () => xhr.abort() };
}

/** Best effort: drop an early upload that was replaced or cancelled. */
export async function discardUpload(path: string) {
  await getBrowserClient()?.storage.from("news-media").remove([path]).catch(() => {});
}

/** Record an uploaded file in the media library. */
export async function recordMedia(
  upload: { path: string; url: string },
  meta: { fileName: string; alt: string; caption?: string; credit?: string; width: number; height: number; bytes: number },
): Promise<MediaItem> {
  const supabase = getBrowserClient();
  if (!supabase) throw new Error("Supabase is not configured.");
  const { data: user } = await supabase.auth.getUser();
  const { data, error } = await supabase
    .from("news_media")
    .insert({
      url: upload.url,
      path: upload.path,
      file_name: meta.fileName,
      alt: meta.alt || null,
      caption: meta.caption || null,
      credit: meta.credit || null,
      width: meta.width,
      height: meta.height,
      bytes: meta.bytes,
      created_by: user.user?.id ?? null,
    })
    .select("*")
    .single();
  if (error) throw new Error(error.message);
  return data as MediaItem;
}

export async function searchLibrary(q: string, limit = 48): Promise<MediaItem[]> {
  const supabase = getBrowserClient();
  if (!supabase) return [];
  let req = supabase.from("news_media").select("*").order("created_at", { ascending: false }).limit(limit);
  const term = q.trim().replace(/[%_,()*"\\:]/g, " ").slice(0, 80);
  if (term) req = req.or(`alt.ilike.%${term}%,caption.ilike.%${term}%,file_name.ilike.%${term}%,credit.ilike.%${term}%`);
  const { data } = await req;
  return (data as MediaItem[] | null) ?? [];
}

export type AvifResponse =
  | { status: "converted"; sourceBytes: number; avifBytes: number }
  | { status: "skipped"; reason: string }
  | { status: "failed"; error: string };

/**
 * Ask the server to make AVIF copies of a library image (see /api/admin/avif).
 * `auto`: right after an upload — fire and forget; the server does nothing when
 * automatic conversion is off. Never throws.
 */
export async function requestAvif(id: string, opts: { auto?: boolean; force?: boolean } = {}): Promise<AvifResponse> {
  try {
    const res = await fetch("/api/admin/avif", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id, ...opts }),
      keepalive: Boolean(opts.auto), // finishes even if the editor leaves the page
    });
    const data = (await res.json().catch(() => null)) as AvifResponse | null;
    return data ?? { status: "failed", error: `Conversion failed (${res.status}).` };
  } catch {
    return { status: "failed", error: "Network error during conversion." };
  }
}
