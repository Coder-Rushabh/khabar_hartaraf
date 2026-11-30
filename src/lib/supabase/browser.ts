"use client";
import { createBrowserClient, parseCookieHeader, serializeCookieHeader } from "@supabase/ssr";
import { AUTH_COOKIE_OPTIONS, capCookie, getSupabaseEnv } from "./env";

let client: ReturnType<typeof createBrowserClient> | null = null;

export function getBrowserClient() {
  const env = getSupabaseEnv();
  if (!env) return null;
  client ??= createBrowserClient(env.url, env.key, {
    cookieOptions: AUTH_COOKIE_OPTIONS,
    // Same cookie jar as the default, but with the session lifetime capped (see capCookie).
    cookies: {
      getAll: () => parseCookieHeader(document.cookie).map(({ name, value }) => ({ name, value: value ?? "" })),
      setAll: (cookies) => {
        for (const { name, value, options } of cookies) document.cookie = serializeCookieHeader(name, value, capCookie(options));
      },
    },
  });
  return client;
}
