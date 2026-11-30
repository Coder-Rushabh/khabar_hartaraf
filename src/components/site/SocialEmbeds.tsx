"use client";

import { useEffect } from "react";
import { useConsent } from "@/lib/consent";

declare global {
  interface Window {
    twttr?: { widgets?: { load: (el?: Element) => void } };
    instgrm?: { Embeds?: { process: () => void } };
  }
}

/**
 * Turns a social-post link that sits alone on its own line in the article body
 * into the real embed: X/Twitter, Instagram, Facebook (posts, videos, reels)
 * and Threads. Each network's script loads only when a story has one of its
 * posts. The networks' scripts set tracking cookies, so embeds load only after
 * the reader accepts cookies; until then (and without JavaScript) the plain link
 * stays — still readable and clickable.
 */
type Kind = "x" | "instagram" | "facebook" | "threads";

export const SOCIAL_PATTERNS: Record<Kind, RegExp> = {
  x: /^https:\/\/(www\.)?(x|twitter)\.com\/[^/]+\/status\/\d+/i,
  instagram: /^https:\/\/(www\.)?instagram\.com\/(p|reel|reels|tv)\/[\w-]+/i,
  facebook:
    /^https:\/\/((www\.|m\.|web\.)?facebook\.com\/([^/]+\/(posts|videos)\/|reel\/|watch\/?\?v=|share\/[prv]\/|photo|permalink\.php)|fb\.watch\/)/i,
  threads: /^https:\/\/(www\.)?threads\.(net|com)\/@[\w.]+\/post\/[\w-]+/i,
};

export function socialKind(url: string): Kind | null {
  for (const k of Object.keys(SOCIAL_PATTERNS) as Kind[]) if (SOCIAL_PATTERNS[k].test(url)) return k;
  return null;
}

function loadScript(id: string, src: string, onReady?: () => void) {
  const existing = document.getElementById(id) as HTMLScriptElement | null;
  if (existing) return onReady?.();
  const s = document.createElement("script");
  s.id = id;
  s.src = src;
  s.async = true;
  if (onReady) s.onload = onReady;
  document.body.appendChild(s);
}

function wrap(el: HTMLElement) {
  const box = document.createElement("div");
  box.className = "social-embed";
  box.appendChild(el);
  return box;
}

export function SocialEmbeds({ selector = ".article-body" }: { selector?: string }) {
  const consent = useConsent();
  useEffect(() => {
    if (!consent) return;
    // The story body can be split into several blocks (e.g. around "यह भी पढ़ें").
    const roots = Array.from(document.querySelectorAll(selector));
    const links = roots
      .flatMap((r) => Array.from(r.querySelectorAll<HTMLAnchorElement>("p > a[href]")))
      .filter((a) => a.parentElement?.textContent?.trim() === a.textContent?.trim());

    const used = new Set<Kind>();
    for (const a of links) {
      const kind = socialKind(a.href);
      if (!kind) continue;
      const p = a.parentElement!;
      const url = a.href.split("?")[0];

      if (kind === "x") {
        const bq = document.createElement("blockquote");
        bq.className = "twitter-tweet";
        bq.setAttribute("data-dnt", "true");
        const inner = document.createElement("a");
        inner.href = url.replace(/:\/\/(www\.)?x\.com\//, "://twitter.com/");
        inner.textContent = url;
        bq.appendChild(inner);
        p.replaceWith(wrap(bq));
      } else if (kind === "instagram") {
        const bq = document.createElement("blockquote");
        bq.className = "instagram-media";
        bq.setAttribute("data-instgrm-permalink", url.endsWith("/") ? url : `${url}/`);
        bq.setAttribute("data-instgrm-version", "14");
        const inner = document.createElement("a");
        inner.href = url;
        inner.textContent = "Instagram पर देखें";
        bq.appendChild(inner);
        p.replaceWith(wrap(bq));
      } else if (kind === "threads") {
        const bq = document.createElement("blockquote");
        bq.className = "text-post-media";
        bq.setAttribute("data-text-post-permalink", url);
        const inner = document.createElement("a");
        inner.href = url;
        inner.textContent = "Threads पर देखें";
        bq.appendChild(inner);
        p.replaceWith(wrap(bq));
      } else {
        // Facebook: official iframe plugin — no SDK needed.
        const isVideo = /\/(videos?|reel|watch)\b|fb\.watch/i.test(url);
        const f = document.createElement("iframe");
        f.src = `https://www.facebook.com/plugins/${isVideo ? "video" : "post"}.php?href=${encodeURIComponent(url)}&show_text=true&width=500`;
        f.title = "Facebook पोस्ट";
        f.loading = "lazy";
        f.allow = "autoplay; clipboard-write; encrypted-media; picture-in-picture; web-share";
        f.setAttribute("allowfullscreen", "true");
        f.className = isVideo ? "facebook-embed facebook-embed--video" : "facebook-embed";
        p.replaceWith(wrap(f));
      }
      used.add(kind);
    }

    if (used.has("x")) {
      if (window.twttr?.widgets) roots.forEach((r) => window.twttr!.widgets!.load(r));
      else loadScript("twitter-wjs", "https://platform.twitter.com/widgets.js");
    }
    if (used.has("instagram")) {
      if (window.instgrm?.Embeds) window.instgrm.Embeds.process();
      else loadScript("instagram-embed", "https://www.instagram.com/embed.js", () => window.instgrm?.Embeds?.process());
    }
    if (used.has("threads")) loadScript("threads-embed", "https://www.threads.net/embed.js");
  }, [selector, consent]);
  return null;
}
