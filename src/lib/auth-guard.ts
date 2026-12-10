import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { hit, peek, reset } from "./rate-limit";
import { createPublicClient } from "./supabase/public";

/**
 * Sign-in limits, shared by the password and code steps.
 *
 * Two layers: an in-memory counter (instant, per server) and the security log
 * in the database (survives restarts, counts across servers; see
 * news_login_wait in supabase/migrations/20261210000000_two_step_login.sql).
 * Wrong passwords and wrong codes count together: 5 per account or 20 per
 * address in 15 minutes, then that account / address waits out the window.
 */
export const LOGIN_WINDOW = 15 * 60_000;
export const MAX_FAILS_PER_EMAIL = 5;
export const MAX_FAILS_PER_IP = 20;

export type AuthEvent = "login_failed" | "login_locked" | "login_ok" | "mfa_failed" | "mfa_enrolled" | "mfa_removed";

/**
 * Write to the security log (Admin → Security) and the server log. Never blocks sign-in.
 * Pass the signed-in client to record who did it (two-step changes).
 */
export async function logAuthEvent(kind: AuthEvent, email: string, ip: string, client?: SupabaseClient) {
  console.warn(JSON.stringify({ security: kind, email, ip, at: new Date().toISOString() }));
  try {
    await (client ?? createPublicClient())?.rpc("news_log_auth_event", { p_kind: kind, p_email: email, p_ip: ip });
  } catch {
    /* logging must not break sign-in */
  }
}

const keys = (email: string, ip: string) => ({ ip: `login:ip:${ip}`, email: `login:email:${email.toLowerCase()}` });

/** Seconds this email / address must wait before trying again (0 = go ahead). */
export async function loginWait(email: string, ip: string): Promise<number> {
  const k = keys(email, ip);
  const byIp = peek(k.ip, MAX_FAILS_PER_IP);
  const byEmail = peek(k.email, MAX_FAILS_PER_EMAIL);
  let wait = Math.max(byIp.ok ? 0 : byIp.retryAfter, byEmail.ok ? 0 : byEmail.retryAfter);
  try {
    const { data, error } = (await createPublicClient()?.rpc("news_login_wait", { p_email: email, p_ip: ip })) ?? {};
    if (!error && typeof data === "number") wait = Math.max(wait, data);
  } catch {
    /* database unreachable or migration not run: the in-memory limit still applies */
  }
  return wait;
}

/** Count one failed attempt (wrong password or wrong code). */
export function countFailure(email: string, ip: string) {
  const k = keys(email, ip);
  hit(k.ip, MAX_FAILS_PER_IP, LOGIN_WINDOW);
  hit(k.email, MAX_FAILS_PER_EMAIL, LOGIN_WINDOW);
}

export function clearFailures(email: string) {
  reset(keys(email, "").email);
}

export function lockedMessage(seconds: number) {
  const minutes = Math.max(1, Math.ceil(seconds / 60));
  return `Too many failed attempts. Sign-in is locked — try again in ${minutes} minute${minutes === 1 ? "" : "s"}.`;
}
