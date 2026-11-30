export type FormState = { ok?: boolean; error?: string; message?: string } | null;

export function str(fd: FormData, key: string) {
  const v = fd.get(key);
  return typeof v === "string" ? v.trim() : "";
}

export function nullable(fd: FormData, key: string) {
  return str(fd, key) || null;
}

/** Text clipped to `max` characters (null when empty). */
export function text(fd: FormData, key: string, max: number) {
  return str(fd, key).slice(0, max) || null;
}

export class InvalidField extends Error {}

/**
 * An absolute http(s) URL, or a site-relative path when `allowPath`.
 * Rejects javascript:, data: and other schemes. Throws InvalidField with a
 * readable message so actions can turn it into a form error.
 */
export function url(fd: FormData, key: string, label: string, { allowPath = false } = {}) {
  const v = str(fd, key);
  if (!v) return null;
  if (v.length > 2000) throw new InvalidField(`${label} is too long.`);
  if (allowPath && v.startsWith("/") && !v.startsWith("//")) return v;
  try {
    const u = new URL(v);
    if (u.protocol === "https:" || u.protocol === "http:") return u.toString();
  } catch {}
  throw new InvalidField(`${label} must be a full link starting with https://`);
}

export const EMAIL_RE = /^[^\s@<>"]+@[^\s@<>"]+\.[^\s@<>"]+$/;

export function email(fd: FormData, key: string, label: string) {
  const v = str(fd, key);
  if (!v) return null;
  if (v.length > 200 || !EMAIL_RE.test(v)) throw new InvalidField(`${label} is not a valid email address.`);
  return v;
}

export function bool(fd: FormData, key: string) {
  return fd.get(key) === "on" || fd.get(key) === "true";
}

/** Accepts a YouTube URL (watch, youtu.be, shorts, embed) or a bare 11-char id. */
export function youtubeId(input: string) {
  const s = input.trim();
  if (/^[\w-]{11}$/.test(s)) return s;
  const m = s.match(/(?:v=|youtu\.be\/|shorts\/|embed\/|live\/)([\w-]{11})/);
  return m?.[1] ?? null;
}
