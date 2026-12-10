import "server-only";
import { cookies } from "next/headers";
import { notFound, redirect } from "next/navigation";
import { connection } from "next/server";
import { GATE_COOKIE, gateOpen } from "./admin-gate";
import { createClient } from "./supabase/server";
import { getSupabaseEnv } from "./supabase/env";
import type { Profile } from "./types";

/**
 * Roles that must use two-step login. They are sent to set it up before they
 * can use the panel. Default: admins and editors (they publish and control
 * site-wide code). Set TWO_STEP_ROLES=admin,editor,reporter to include everyone.
 */
export const TWO_STEP_ROLES = (process.env.TWO_STEP_ROLES ?? "admin,editor")
  .split(",")
  .map((r) => r.trim())
  .filter(Boolean);

/** Hidden admin (src/lib/admin-gate.ts): without the gate cookie, admin code answers like a missing page. */
export async function requireGate() {
  if (!(await gateOpen((await cookies()).get(GATE_COOKIE)?.value))) notFound();
}

/**
 * Returns the signed-in staff member or redirects to login.
 * `setup: true` is for the two-step setup page itself, which must open before
 * two-step login is set up.
 */
export async function requireStaff(opts: { setup?: boolean } = {}) {
  // Always request-time: never let a redirect below be baked into a prerender
  // (e.g. a build without Supabase env vars would otherwise fail on admin routes).
  await connection();
  await requireGate();
  if (!getSupabaseEnv()) redirect("/admin/login");
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/admin/login");

  // Has an authenticator but this session hasn't passed the code step yet.
  const { data: aal } = await supabase.auth.mfa.getAuthenticatorAssuranceLevel();
  const hasTwoStep = aal?.nextLevel === "aal2";
  if (hasTwoStep && aal?.currentLevel !== "aal2") redirect("/admin/verify");

  const { data: profile } = await supabase
    .from("news_profiles")
    .select("*")
    .eq("id", user.id)
    .maybeSingle<Profile>();

  if (!profile) {
    redirect("/admin/login?denied=1");
  }
  if (!hasTwoStep && !opts.setup && TWO_STEP_ROLES.includes(profile.role)) redirect("/admin/two-step?required=1");
  return { supabase, user, profile, hasTwoStep };
}

/** Editors and admins (can publish and manage site structure). */
export async function requireEditor() {
  const ctx = await requireStaff();
  if (ctx.profile.role === "reporter") redirect("/admin?denied=editor");
  return ctx;
}

export async function requireAdmin() {
  const ctx = await requireStaff();
  if (ctx.profile.role !== "admin") redirect("/admin?denied=admin");
  return ctx;
}
