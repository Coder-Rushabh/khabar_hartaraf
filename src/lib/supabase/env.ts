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

/** The live site. Used when NEXT_PUBLIC_SITE_URL is missing or invalid in a production build. */
const PRODUCTION_URL = "https://www.khabarhartaraf.in";

/** A usable public address: http(s) and not a loopback host such as localhost. */
function isPublicUrl(value: string) {
  try {
    const { protocol, hostname } = new URL(value);
    return (protocol === "https:" || protocol === "http:") && !/^(localhost|127\.|0\.0\.0\.0|\[::1\])/.test(hostname);
  } catch {
    return false;
  }
}

function resolveSiteUrl() {
  const fromEnv = process.env.NEXT_PUBLIC_SITE_URL?.trim() ?? "";
  if (process.env.NODE_ENV !== "production") return fromEnv || "http://localhost:3000";
  // Production: a missing, malformed or localhost value (e.g. copied from
  // .env.example into the host's settings) would put localhost into every
  // canonical, og:url, og:image, sitemap, feed and schema URL. Never allow it.
  return isPublicUrl(fromEnv) ? fromEnv : PRODUCTION_URL;
}

/**
 * Absolute base for canonical, og:url, og:image, sitemaps, feeds and schema.
 * NEXT_PUBLIC_* values are baked in at build time.
 */
export const SITE_URL = resolveSiteUrl().replace(/\/+$/, "");
