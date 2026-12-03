export function getSupabaseEnv(): { url: string; key: string } | null {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key =
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ??
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
  if (!url || !key || url.includes("YOUR-PROJECT")) return null;
  return { url, key };
}

/**
 * Session cookie settings (all Supabase clients). Defaults would be non-Secure
 * and live 400 days. Secure in production (HTTPS only), SameSite=Lax blocks
 * cross-site POSTs carrying the session, and an idle admin is signed out after
 * 7 days. httpOnly stays off: the admin's media uploader talks to Supabase from
 * the browser and needs the session.
 */
export const AUTH_COOKIE_OPTIONS = {
  path: "/",
  sameSite: "lax" as const,
  secure: process.env.NODE_ENV === "production",
};

export const SESSION_MAX_AGE = 7 * 24 * 60 * 60;

/**
 * @supabase/ssr always writes its own 400-day Max-Age (it overrides
 * cookieOptions.maxAge), so cap it wherever cookies are actually written.
 * Removals (maxAge 0) pass through untouched.
 */
export function capCookie<T extends { maxAge?: number }>(options: T | undefined): T {
  const o = { ...(options ?? ({} as T)) };
  if (o.maxAge === undefined || o.maxAge > SESSION_MAX_AGE) o.maxAge = SESSION_MAX_AGE;
  return o;
}

/** The live site. Used when NEXT_PUBLIC_SITE_URL isn't set in a production build. */
const PRODUCTION_URL = "https://www.khabarhartaraf.in";

/**
 * Absolute base for canonical, og:url, og:image, sitemaps and feeds.
 * NEXT_PUBLIC_* values are baked in at build time, so a production build
 * without the variable must never fall back to localhost (that leaked
 * localhost into og:url/og:image). Localhost is only the dev default.
 */
export const SITE_URL = (
  process.env.NEXT_PUBLIC_SITE_URL?.trim() ||
  (process.env.NODE_ENV === "production" ? PRODUCTION_URL : "http://localhost:3000")
).replace(/\/+$/, "");
