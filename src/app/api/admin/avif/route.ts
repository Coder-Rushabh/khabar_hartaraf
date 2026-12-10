import { cookies } from "next/headers";
import { GATE_COOKIE, gateOpen } from "@/lib/admin-gate";
import { connection } from "next/server";
import { revalidateTag } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { getSupabaseEnv } from "@/lib/supabase/env";
import { hit } from "@/lib/rate-limit";
import { convertToAvif, getAvifSettings } from "@/lib/avif";
import { CONTENT_TAG } from "@/lib/data";

// One image (4 AVIF sizes) per request; the bulk converter calls this in a loop.
export const maxDuration = 60;

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/**
 * POST /api/admin/avif — make AVIF copies of one media-library image.
 *
 * Body: { id: <media id>, auto?: true, force?: true }
 *   auto  — sent by the uploader right after an upload; does nothing when
 *           automatic conversion is switched off in the settings.
 *   force — convert again even if copies with the same settings exist.
 *
 * Staff only. The uploader fires this without waiting, so publishing is never
 * held up by the conversion.
 */
export async function POST(request: Request) {
  await connection();
  // Hidden admin: without the gate cookie this address doesn't exist.
  if (!(await gateOpen((await cookies()).get(GATE_COOKIE)?.value))) return new Response("Not found", { status: 404 });
  if (!getSupabaseEnv()) return Response.json({ status: "failed", error: "Not configured" }, { status: 503 });

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return Response.json({ status: "failed", error: "Please log in again." }, { status: 401 });
  const { data: aal } = await supabase.auth.mfa.getAuthenticatorAssuranceLevel();
  if (aal?.nextLevel === "aal2" && aal.currentLevel !== "aal2") return Response.json({ status: "failed", error: "Please log in again." }, { status: 401 });
  const { data: profile } = await supabase.from("news_profiles").select("id").eq("id", user.id).maybeSingle();
  if (!profile) return Response.json({ status: "failed", error: "Not allowed." }, { status: 403 });

  const limit = hit(`avif:${user.id}`, 40, 60_000);
  if (!limit.ok) {
    return Response.json(
      { status: "failed", error: "Too many conversions at once — wait a minute." },
      { status: 429, headers: { "Retry-After": String(limit.retryAfter) } },
    );
  }

  let body: { id?: unknown; auto?: unknown; force?: unknown };
  try {
    body = await request.json();
  } catch {
    return Response.json({ status: "failed", error: "Bad request." }, { status: 400 });
  }
  const id = typeof body.id === "string" && UUID_RE.test(body.id) ? body.id : null;
  if (!id) return Response.json({ status: "failed", error: "Missing image id." }, { status: 400 });

  const settings = await getAvifSettings(supabase);
  if (body.auto === true && !settings.enabled) {
    return Response.json({ status: "skipped", reason: "Automatic AVIF conversion is switched off." });
  }

  const { data: media } = await supabase.from("news_media").select("url").eq("id", id).maybeSingle();
  if (!media?.url) return Response.json({ status: "failed", error: "Image not found." }, { status: 404 });

  const result = await convertToAvif(supabase, media.url as string, settings, { force: body.force === true });
  if (result.status === "converted") revalidateTag(CONTENT_TAG, "max"); // pages pick up the new copies
  return Response.json(result, { status: result.status === "failed" ? 500 : 200 });
}
