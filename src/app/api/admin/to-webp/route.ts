import { cookies } from "next/headers";
import { GATE_COOKIE, gateOpen } from "@/lib/admin-gate";
import sharp from "sharp";
import { connection } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { getSupabaseEnv } from "@/lib/supabase/env";
import { hit } from "@/lib/rate-limit";

const MAX_BYTES = 8 * 1024 * 1024; // the client sends an already-resized JPEG (~0.3–2 MB)
const MAX_WIDTH = 1600; // same cap as the browser uploader

/**
 * POST /api/admin/to-webp — image bytes in, WebP out.
 *
 * Fallback for browsers that can't encode WebP from a canvas (Safari returns a
 * PNG instead), so every image in the media library is stored as WebP whatever
 * browser the editor uses. Staff only. Metadata (EXIF, GPS) is stripped.
 */
export async function POST(request: Request) {
  await connection();
  // Hidden admin: without the gate cookie this address doesn't exist.
  if (!(await gateOpen((await cookies()).get(GATE_COOKIE)?.value))) return new Response("Not found", { status: 404 });
  if (!getSupabaseEnv()) return new Response("Not configured", { status: 503 });

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return new Response("Please log in again.", { status: 401 });
  const { data: aal } = await supabase.auth.mfa.getAuthenticatorAssuranceLevel();
  if (aal?.nextLevel === "aal2" && aal.currentLevel !== "aal2") return new Response("Please log in again.", { status: 401 });
  const { data: profile } = await supabase.from("news_profiles").select("id").eq("id", user.id).maybeSingle();
  if (!profile) return new Response("Not allowed.", { status: 403 });

  const limit = hit(`to-webp:${user.id}`, 60, 60_000);
  if (!limit.ok) return new Response("Too many images at once — wait a minute.", { status: 429, headers: { "Retry-After": String(limit.retryAfter) } });

  const input = Buffer.from(await request.arrayBuffer());
  if (input.length === 0) return new Response("No image received.", { status: 400 });
  if (input.length > MAX_BYTES) return new Response("Image too large.", { status: 413 });

  try {
    const { data, info } = await sharp(input, { limitInputPixels: 50_000_000 })
      .rotate() // honour EXIF orientation before metadata is dropped
      .resize({ width: MAX_WIDTH, withoutEnlargement: true })
      .webp({ quality: 82, effort: 4 })
      .toBuffer({ resolveWithObject: true });
    return new Response(new Uint8Array(data), {
      headers: {
        "Content-Type": "image/webp",
        "Cache-Control": "no-store",
        "X-Image-Width": String(info.width),
        "X-Image-Height": String(info.height),
      },
    });
  } catch {
    return new Response("Could not read that image.", { status: 415 });
  }
}
