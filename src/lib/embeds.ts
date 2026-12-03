/**
 * Trusted embed providers for story bodies: the only media editors can embed.
 * Shared by the editor (detect + preview), the site (SocialEmbeds) and the
 * admin CSP. Anything not matched here is refused in the editor, and on the
 * site it stays a plain link.
 *
 * Storage:
 *   - YouTube   → <div data-youtube-video><iframe src="youtube-nocookie…"></div>
 *                 (sanitizer allows only YouTube iframe hosts)
 *   - all others → <p data-embed="kind"><a href="url">url</a></p>
 *                 turned into the real embed on the article page after the
 *                 reader accepts cookies (the networks set tracking cookies).
 */

export type EmbedKind = "youtube" | "x" | "instagram" | "facebook" | "threads" | "vimeo" | "dailymotion";

export const EMBED_LABELS: Record<EmbedKind, string> = {
  youtube: "YouTube video",
  x: "X (Twitter) post",
  instagram: "Instagram post / reel",
  facebook: "Facebook post / video",
  threads: "Threads post",
  vimeo: "Vimeo video",
  dailymotion: "Dailymotion video",
};

const PATTERNS: Record<EmbedKind, RegExp> = {
  youtube: /^https:\/\/((www|m)\.)?(youtube\.com\/(watch\?|shorts\/|live\/|embed\/)|youtube-nocookie\.com\/embed\/|youtu\.be\/)/i,
  x: /^https:\/\/(www\.|mobile\.)?(x|twitter)\.com\/\w+\/status\/\d+/i,
  instagram: /^https:\/\/(www\.)?instagram\.com\/(p|reel|reels|tv)\/[\w-]+/i,
  facebook:
    /^https:\/\/((www\.|m\.|web\.)?facebook\.com\/([^/]+\/(posts|videos)\/|reel\/|watch\/?\?v=|share\/[prv]\/|photo|permalink\.php)|fb\.watch\/)/i,
  threads: /^https:\/\/(www\.)?threads\.(net|com)\/@[\w.]+\/post\/[\w-]+/i,
  vimeo: /^https:\/\/(www\.|player\.)?vimeo\.com\/(video\/)?\d+/i,
  dailymotion: /^https:\/\/((www\.)?dailymotion\.com\/(embed\/)?video\/[a-z0-9]+|dai\.ly\/[a-z0-9]+)/i,
};

/** Social / video kinds stored as a link paragraph (everything but YouTube). */
export type LinkEmbedKind = Exclude<EmbedKind, "youtube">;

export function embedKind(url: string): EmbedKind | null {
  for (const k of Object.keys(PATTERNS) as EmbedKind[]) if (PATTERNS[k].test(url)) return k;
  return null;
}

/** Hosts the admin editor may frame for previews (see next.config.ts). */
export const EMBED_FRAME_HOSTS = [
  "https://www.youtube.com",
  "https://www.youtube-nocookie.com",
  "https://platform.twitter.com",
  "https://www.instagram.com",
  "https://www.facebook.com",
  "https://www.threads.net",
  "https://www.threads.com",
  "https://player.vimeo.com",
  "https://www.dailymotion.com",
];

/**
 * Pull the media URL out of whatever was pasted: a plain link, or a provider's
 * embed code (<iframe src>, <blockquote> with a permalink / cite / link).
 * Only the URL is kept; the pasted HTML itself is never inserted.
 */
export function extractEmbedUrl(raw: string): string | null {
  const s = raw.trim();
  if (!s) return null;
  if (!s.startsWith("<")) return s.split(/\s/)[0];
  const decode = (u: string) => u.replace(/&amp;/g, "&");
  const attr = (name: string) => s.match(new RegExp(`${name}\\s*=\\s*["']([^"']+)["']`, "i"))?.[1];
  // Facebook's iframe code wraps the real URL in ?href=
  const src = attr("src");
  if (src && /facebook\.com\/plugins\//i.test(src)) {
    const href = new URL(decode(src), "https://www.facebook.com").searchParams.get("href");
    if (href) return href;
  }
  const candidates = [
    attr("data-instgrm-permalink"),
    attr("data-text-post-permalink"),
    attr("cite"),
    src,
    ...[...s.matchAll(/href\s*=\s*["']([^"']+)["']/gi)].map((m) => m[1]),
  ].filter((u): u is string => !!u);
  // X embed code links the author's profile first; the status link is the one we want.
  return decode(candidates.find((u) => embedKind(decode(u))) ?? candidates[0] ?? "") || null;
}

export function youtubeIdFrom(url: string) {
  return url.match(/(?:v=|youtu\.be\/|shorts\/|embed\/|live\/)([\w-]{11})/)?.[1] ?? null;
}

/** Canonical link to store (drops tracking query strings where the id is in the path). */
export function cleanEmbedUrl(kind: LinkEmbedKind, url: string) {
  if (kind === "facebook") return url; // ?v= / story_fbid live in the query
  return url.split(/[?#]/)[0];
}

/**
 * An iframe URL that shows the item without any provider script. Used for the
 * editor preview, and on the site for Facebook / Vimeo / Dailymotion.
 * `height` is a sensible box size; null = 16:9 video.
 */
export function embedFrame(kind: EmbedKind, url: string): { src: string; height: number | null; vertical?: boolean } | null {
  switch (kind) {
    case "youtube": {
      const id = youtubeIdFrom(url);
      return id ? { src: `https://www.youtube-nocookie.com/embed/${id}`, height: null } : null;
    }
    case "x": {
      const id = url.match(/status\/(\d+)/)?.[1];
      return id ? { src: `https://platform.twitter.com/embed/Tweet.html?id=${id}&dnt=true`, height: 560 } : null;
    }
    case "instagram": {
      const m = url.match(/instagram\.com\/(p|reel|reels|tv)\/([\w-]+)/i);
      return m ? { src: `https://www.instagram.com/${m[1] === "reels" ? "reel" : m[1]}/${m[2]}/embed/`, height: 620 } : null;
    }
    case "threads":
      return { src: `${url.split(/[?#]/)[0].replace(/\/$/, "")}/embed`, height: 520 };
    case "facebook": {
      const isVideo = /\/(videos?|reel|watch)\b|fb\.watch/i.test(url);
      return {
        src: `https://www.facebook.com/plugins/${isVideo ? "video" : "post"}.php?href=${encodeURIComponent(url)}&show_text=true&width=500`,
        height: isVideo ? null : 640,
        vertical: isVideo,
      };
    }
    case "vimeo": {
      const id = url.match(/vimeo\.com\/(?:video\/)?(\d+)/i)?.[1];
      return id ? { src: `https://player.vimeo.com/video/${id}?dnt=1`, height: null } : null;
    }
    case "dailymotion": {
      const id = url.match(/(?:video\/|dai\.ly\/)([a-z0-9]+)/i)?.[1];
      return id ? { src: `https://www.dailymotion.com/embed/video/${id}`, height: null } : null;
    }
  }
}
