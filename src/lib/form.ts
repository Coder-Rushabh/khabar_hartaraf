export type FormState = { ok?: boolean; error?: string; message?: string } | null;

export function str(fd: FormData, key: string) {
  const v = fd.get(key);
  return typeof v === "string" ? v.trim() : "";
}

export function nullable(fd: FormData, key: string) {
  return str(fd, key) || null;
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
