import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { canOptimize } from "./utils";

const MAX_BYTES = 15 * 1024 * 1024;

/**
 * A ~16px-wide WebP of the image as a data: URL (~150–300 bytes). next/image
 * scales it up and blurs it while the real image loads, so readers see the
 * picture's colours and shapes instead of a grey box.
 */
export async function makePlaceholder(url: string): Promise<string | null> {
  try {
    const res = await fetch(url, { signal: AbortSignal.timeout(8000) });
    if (!res.ok) return null;
    if (Number(res.headers.get("content-length") ?? 0) > MAX_BYTES) return null;
    const input = Buffer.from(await res.arrayBuffer());
    if (input.byteLength > MAX_BYTES) return null;
    const { default: sharp } = await import("sharp");
    const out = await sharp(input, { failOn: "none", limitInputPixels: 40_000_000 })
      .rotate()
      .resize(16, 16, { fit: "inside" })
      .webp({ quality: 40 })
      .toBuffer();
    return `data:image/webp;base64,${out.toString("base64")}`;
  } catch {
    return null;
  }
}

/** Make and store a placeholder for `url` unless one exists. Never throws. */
export async function ensurePlaceholder(supabase: SupabaseClient, url: string | null | undefined, timeoutMs = 4000) {
  // Only our own storage and the known image hosts: the server never fetches arbitrary URLs.
  if (!url || !/^https:\/\//.test(url) || !canOptimize(url)) return;
  const work = (async () => {
    const { data, error } = await supabase.from("news_image_placeholders").select("url").eq("url", url).maybeSingle();
    if (error || data) return; // table missing (migration not run) or already done
    const dataUrl = await makePlaceholder(url);
    if (dataUrl) await supabase.from("news_image_placeholders").upsert({ url, data_url: dataUrl });
  })().catch(() => {});
  await Promise.race([work, new Promise((r) => setTimeout(r, timeoutMs))]);
}
