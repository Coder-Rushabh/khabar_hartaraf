import "server-only";
import { headers } from "next/headers";

/**
 * Small in-memory rate limiter (fixed window per key).
 *
 * State lives in this server process. On a single server that is exact; on
 * serverless hosting each instance counts separately, so treat it as a first
 * line of defence — the database adds hard limits where it matters (contact
 * form) and Supabase Auth has its own limits on sign-in.
 */
type Bucket = { count: number; resetAt: number };
const buckets = new Map<string, Bucket>();
let lastSweep = 0;

function sweep(now: number) {
  if (now - lastSweep < 60_000) return;
  lastSweep = now;
  for (const [k, b] of buckets) if (b.resetAt <= now) buckets.delete(k);
}

export type Limit = { ok: boolean; remaining: number; retryAfter: number };

/** Count one hit for `key`; at most `max` hits per `windowMs`. */
export function hit(key: string, max: number, windowMs: number): Limit {
  const now = Date.now();
  sweep(now);
  let b = buckets.get(key);
  if (!b || b.resetAt <= now) {
    b = { count: 0, resetAt: now + windowMs };
    buckets.set(key, b);
  }
  b.count++;
  return { ok: b.count <= max, remaining: Math.max(0, max - b.count), retryAfter: Math.ceil((b.resetAt - now) / 1000) };
}

/** Check without counting. */
export function peek(key: string, max: number): Limit {
  const now = Date.now();
  const b = buckets.get(key);
  if (!b || b.resetAt <= now) return { ok: true, remaining: max, retryAfter: 0 };
  return { ok: b.count < max, remaining: Math.max(0, max - b.count), retryAfter: Math.ceil((b.resetAt - now) / 1000) };
}

export function reset(key: string) {
  buckets.delete(key);
}

/** The visitor's IP as reported by the hosting proxy (Vercel / nginx set x-forwarded-for). */
export function ipFrom(h: Headers) {
  return (h.get("x-forwarded-for")?.split(",")[0] ?? h.get("x-real-ip") ?? "unknown").trim().slice(0, 64);
}

export async function clientIp() {
  return ipFrom(await headers());
}
