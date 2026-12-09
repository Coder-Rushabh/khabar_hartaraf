import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";
import { AUTH_COOKIE_OPTIONS, capCookie, getSupabaseEnv } from "@/lib/supabase/env";

// ---------------------------------------------------------------------------
// Redirects managed in Admin → Redirects (exact 301 / 302 codes).
// Kept in memory per server instance and refreshed every 60 seconds.
// ---------------------------------------------------------------------------
type Rule = { to: string; code: 301 | 302 };
let rules: Map<string, Rule> | null = null;
let loadedAt = 0;
let loading: Promise<void> | null = null;

async function loadRules(url: string, key: string) {
  try {
    const res = await fetch(`${url}/rest/v1/news_redirects?select=from_path,to_path,status_code`, {
      headers: { apikey: key, Authorization: `Bearer ${key}` },
      cache: "no-store",
    });
    if (!res.ok) return;
    const rows = (await res.json()) as { from_path: string; to_path: string; status_code: number }[];
    rules = new Map(rows.map((r) => [r.from_path, { to: r.to_path, code: r.status_code === 302 ? 302 : 301 }]));
    loadedAt = Date.now();
  } catch {
    /* keep the previous rules if Supabase is unreachable */
  }
}

async function getRules(url: string, key: string) {
  if (!rules || Date.now() - loadedAt > 60_000) {
    loading ??= loadRules(url, key).finally(() => (loading = null));
    if (!rules) await loading; // first request waits; later ones use the old copy while refreshing
  }
  return rules;
}

/**
 * 1. Site-wide: apply admin-managed redirects.
 * 2. /admin: refresh the Supabase session cookie and send signed-out users to the
 *    login page. Real authorization happens in the admin layout, actions and RLS.
 */
export async function proxy(request: NextRequest) {
  // Enforce HTTPS in production when the hosting proxy reports a plain-HTTP request
  // (HSTS in next.config.ts then keeps browsers on HTTPS).
  if (process.env.NODE_ENV === "production" && request.headers.get("x-forwarded-proto") === "http") {
    // The public host as the hosting proxy saw it (nextUrl may hold the internal bind address).
    const host = (request.headers.get("x-forwarded-host") ?? request.headers.get("host") ?? "").split(",")[0].trim();
    if (host && !/^(localhost|127\.0\.0\.1)(:\d+)?$/.test(host)) {
      const { pathname, search } = request.nextUrl;
      return NextResponse.redirect(`https://${host.replace(/:\d+$/, "")}${pathname}${search}`, 308);
    }
  }

  const { pathname } = request.nextUrl;

  // Content negotiation: agents asking for Markdown get the homepage as Markdown.
  if (pathname === "/") {
    if (prefersMarkdown(request.headers.get("accept"))) {
      const url = request.nextUrl.clone();
      url.pathname = "/index.md";
      return NextResponse.rewrite(url, { headers: { Vary: "Accept" } });
    }
    const res = NextResponse.next();
    res.headers.set("Vary", "Accept");
    return res;
  }

  const env = getSupabaseEnv();
  if (!env) return NextResponse.next();

  if (!pathname.startsWith("/admin")) {
    const map = await getRules(env.url, env.key);
    const path = pathname.length > 1 ? pathname.replace(/\/+$/, "") : pathname;
    const rule = map?.get(path) ?? map?.get(decodeURIComponentSafe(path));
    if (rule) return NextResponse.redirect(new URL(rule.to, request.url), rule.code);
    return paginate(request, path) ?? NextResponse.next();
  }

  const isLogin = pathname.startsWith("/admin/login");
  let response = NextResponse.next({ request });
  const supabase = createServerClient(env.url, env.key, {
    cookieOptions: AUTH_COOKIE_OPTIONS,
    cookies: {
      getAll() {
        return request.cookies.getAll();
      },
      setAll(cookiesToSet, headers) {
        cookiesToSet.forEach(({ name, value }) => request.cookies.set(name, value));
        response = NextResponse.next({ request });
        cookiesToSet.forEach(({ name, value, options }) => response.cookies.set(name, value, capCookie(options)));
        Object.entries(headers ?? {}).forEach(([k, v]) => response.headers.set(k, v));
      },
    },
  });

  const { data } = await supabase.auth.getClaims();
  const signedIn = Boolean(data?.claims);

  if (!signedIn && !isLogin) {
    const url = request.nextUrl.clone();
    url.pathname = "/admin/login";
    url.search = "";
    return NextResponse.redirect(url);
  }
  // "denied" = signed in but not news staff (e.g. a user of the other app sharing
  // this Supabase project) — let them see the login page instead of looping.
  if (signedIn && isLogin && !request.nextUrl.searchParams.has("denied")) {
    const url = request.nextUrl.clone();
    url.pathname = "/admin";
    url.search = "";
    return NextResponse.redirect(url);
  }
  return response;
}

/**
 * Listing pagination. Public URLs are `/latest?page=3`, `/politics?page=2`,
 * `/india/uttar-pradesh?page=2`, `/topic/x?page=2`, `/author/x?page=2`.
 * Reading searchParams in a page makes it render on every request, so they are
 * rewritten to internal `…/p/<n>` routes that are prerendered and served from
 * the CDN cache. Requests for the internal path itself go to the public URL.
 */
function paginate(request: NextRequest, path: string) {
  const internal = /^(\/[^/]+(?:\/[^/]+)?)\/p\/(\d+)$/.exec(path);
  if (internal) {
    const url = request.nextUrl.clone();
    url.pathname = internal[1];
    url.searchParams.set("page", internal[2]);
    return NextResponse.redirect(url, 308);
  }

  const page = request.nextUrl.searchParams.get("page");
  if (!page || !/^[1-9]\d{0,3}$/.test(page) || page === "1") return null; // page 1 is the plain (static) URL
  const segments = path.split("/").filter(Boolean);
  if (segments.length < 1 || segments.length > 2 || segments[0] === "search") return null;
  if (/^\d+$/.test(segments[1] ?? "")) return null; // /<post-slug>/<number> is an article, not a listing
  const url = request.nextUrl.clone();
  url.pathname = `${path}/p/${page}`;
  url.searchParams.delete("page");
  return NextResponse.rewrite(url);
}

/** True when the Accept header ranks text/markdown at least as high as text/html. */
function prefersMarkdown(accept: string | null) {
  if (!accept) return false;
  const q = (type: string) => {
    const part = accept.split(",").map((p) => p.trim()).find((p) => p.split(";")[0].trim().toLowerCase() === type);
    if (!part) return -1;
    const m = /;\s*q=([\d.]+)/.exec(part);
    return m ? Number(m[1]) : 1;
  };
  const md = q("text/markdown");
  return md > 0 && md >= q("text/html");
}

function decodeURIComponentSafe(s: string) {
  try {
    return decodeURIComponent(s);
  } catch {
    return s;
  }
}

export const config = {
  // Everything except Next internals, API routes and files with an extension (images, xml, ico…)
  matcher: ["/((?!_next/|api/|.*\\.[a-zA-Z0-9]+$).*)"],
};
