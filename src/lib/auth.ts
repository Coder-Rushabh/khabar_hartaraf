import "server-only";
import { redirect } from "next/navigation";
import { connection } from "next/server";
import { createClient } from "./supabase/server";
import { getSupabaseEnv } from "./supabase/env";
import type { Profile } from "./types";

/** Returns the signed-in staff member (admin/editor) or redirects to login. */
export async function requireStaff() {
  // Always request-time: never let a redirect below be baked into a prerender
  // (e.g. a build without Supabase env vars would otherwise fail on admin routes).
  await connection();
  if (!getSupabaseEnv()) redirect("/admin/login");
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/admin/login");

  const { data: profile } = await supabase
    .from("news_profiles")
    .select("*")
    .eq("id", user.id)
    .maybeSingle<Profile>();

  if (!profile) {
    redirect("/admin/login?denied=1");
  }
  return { supabase, user, profile };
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
