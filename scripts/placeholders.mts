/**
 * Backfill blurred image previews (news_image_placeholders) for images that
 * existed before previews were generated automatically.
 *
 *   npm run placeholders
 *
 * Signs in as a staff account (DESK_EMAIL / DESK_PASSWORD from .env.desk, or
 * PLACEHOLDER_EMAIL / PLACEHOLDER_PASSWORD), finds every cover and library
 * image without a preview, and makes a ~16px WebP of each. Safe to re-run.
 * Needs supabase/migrations/20261203000000_ux.sql to have been run.
 */
import { existsSync } from "node:fs";
import { createClient } from "@supabase/supabase-js";
import sharp from "sharp";

for (const file of [".env.local", ".env.desk"]) {
  if (existsSync(file)) process.loadEnvFile(file);
}

const need = (...keys: string[]) => {
  for (const k of keys) if (process.env[k]?.trim()) return process.env[k]!.trim();
  console.error(`✖ Missing ${keys.join(" or ")} (see .env.example / .env.desk.example).`);
  process.exit(1);
};

const URL_ = need("NEXT_PUBLIC_SUPABASE_URL");
const KEY = need("NEXT_PUBLIC_SUPABASE_ANON_KEY", "NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY");
const supabaseHost = new URL(URL_).hostname;
const ALLOWED = (u: string) => {
  try {
    const h = new URL(u).hostname;
    return u.startsWith("https://") && (h === supabaseHost || h.endsWith(".supabase.co") || h === "i.ytimg.com" || h.endsWith("picsum.photos"));
  } catch {
    return false;
  }
};

const db = createClient(URL_, KEY, { auth: { persistSession: false } });
const { error: authError } = await db.auth.signInWithPassword({
  email: need("PLACEHOLDER_EMAIL", "DESK_EMAIL"),
  password: need("PLACEHOLDER_PASSWORD", "DESK_PASSWORD"),
});
if (authError) {
  console.error(`✖ Sign-in failed: ${authError.message}`);
  process.exit(1);
}

async function all<T>(table: string, column: string): Promise<T[]> {
  const out: T[] = [];
  for (let from = 0; ; from += 1000) {
    const { data, error } = await db.from(table).select(column).not(column, "is", null).range(from, from + 999);
    if (error) throw new Error(`${table}: ${error.message}`);
    out.push(...((data as T[]) ?? []));
    if (!data || data.length < 1000) return out;
  }
}

const covers = await all<{ cover_image_url: string }>("news_articles", "cover_image_url");
const media = await all<{ url: string }>("news_media", "url");
const done = new Set((await all<{ url: string }>("news_image_placeholders", "url")).map((r) => r.url));
const todo = [...new Set([...covers.map((c) => c.cover_image_url), ...media.map((m) => m.url)])].filter(
  (u) => ALLOWED(u) && !done.has(u),
);

console.log(`${todo.length} image(s) need a preview (${done.size} already done).`);
let ok = 0;
let failed = 0;
const CONCURRENCY = 4;
let next = 0;
await Promise.all(
  Array.from({ length: CONCURRENCY }, async () => {
    while (next < todo.length) {
      const url = todo[next++];
      try {
        const res = await fetch(url, { signal: AbortSignal.timeout(15_000) });
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        const buf = await sharp(Buffer.from(await res.arrayBuffer()), { failOn: "none", limitInputPixels: 40_000_000 })
          .rotate()
          .resize(16, 16, { fit: "inside" })
          .webp({ quality: 40 })
          .toBuffer();
        const { error } = await db
          .from("news_image_placeholders")
          .upsert({ url, data_url: `data:image/webp;base64,${buf.toString("base64")}` });
        if (error) throw new Error(error.message);
        ok++;
      } catch (e) {
        failed++;
        console.warn(`  ✖ ${url}: ${(e as Error).message}`);
      }
      if ((ok + failed) % 25 === 0) console.log(`  ${ok + failed}/${todo.length}`);
    }
  }),
);
console.log(`✓ ${ok} preview(s) made${failed ? `, ${failed} failed` : ""}. New previews appear on the site within a few minutes (page cache).`);
