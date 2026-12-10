/**
 * Hidden admin. With ADMIN_ENTRY_KEY set, every /admin address answers 404 —
 * the same page as any missing URL — to anyone who hasn't first opened the
 * secret entry address /<ADMIN_ENTRY_KEY>. That visit sets an httpOnly cookie
 * (kept for 90 days, renewed while the panel is used) and opens the login.
 *
 * This hides the panel from scanners and password-guessing bots; it is not the
 * lock itself. Password, two-step login and database rules still apply.
 *
 * Used by the proxy, so no "server-only" and no Node APIs (Web Crypto only).
 */

export const GATE_COOKIE = process.env.NODE_ENV === "production" ? "__Host-kh_gate" : "kh_gate";
export const GATE_MAX_AGE = 90 * 24 * 60 * 60;

/** The secret entry key, or null when the admin isn't hidden (key unset or too short to be secret). */
export function entryKey(): string | null {
  const key = process.env.ADMIN_ENTRY_KEY?.trim() ?? "";
  if (key.length < 16) {
    if (key && process.env.NODE_ENV === "production") {
      console.warn("ADMIN_ENTRY_KEY is shorter than 16 characters — admin is NOT hidden.");
    }
    return null;
  }
  if (!/^[A-Za-z0-9_-]+$/.test(key)) {
    console.warn("ADMIN_ENTRY_KEY may only use letters, digits, - and _ — admin is NOT hidden.");
    return null;
  }
  return key;
}

/** Cookie value: a one-way hash of the key, so the cookie never reveals the entry address. */
export async function gateToken(key: string) {
  const data = new TextEncoder().encode(`khabar-admin-gate:${key}`);
  const hash = await crypto.subtle.digest("SHA-256", data);
  return Array.from(new Uint8Array(hash), (b) => b.toString(16).padStart(2, "0")).join("");
}

function sameString(a: string, b: string) {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return diff === 0;
}

/** True when the admin isn't hidden, or the request carries a valid gate cookie. */
export async function gateOpen(cookieValue: string | undefined) {
  const key = entryKey();
  if (!key) return true;
  return Boolean(cookieValue) && sameString(cookieValue!, await gateToken(key));
}

/** Is this the secret entry path? */
export function isEntryPath(pathname: string) {
  const key = entryKey();
  return Boolean(key) && sameString(pathname.replace(/\/+$/, ""), `/${key}`);
}

export const GATE_COOKIE_OPTIONS = {
  httpOnly: true,
  secure: process.env.NODE_ENV === "production",
  sameSite: "lax" as const,
  path: "/",
  maxAge: GATE_MAX_AGE,
};
