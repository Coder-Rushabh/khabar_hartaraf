import "server-only";
import { redirect } from "next/navigation";
import { createClient } from "./supabase/server";
import { getSupabaseEnv } from "./supabase/env";
import type { Profile } from "./types";

/** Returns the signed-in staff member (admin/editor) or redirects to login. */
export async function requireStaff() {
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

export async function requireAdmin() {
  const ctx = await requireStaff();
  if (ctx.profile.role !== "admin") redirect("/admin?denied=admin");
  return ctx;
}
