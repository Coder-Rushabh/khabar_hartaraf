"use client";

import { useEffect } from "react";
import { useConsent } from "@/lib/consent";
import { embedFrame, embedKind, type EmbedKind } from "@/lib/embeds";

declare global {
  interface Window {
    twttr?: { widgets?: { load: (el?: Element) => void } };
    instgrm?: { Embeds?: { process: () => void } };
  }
}

/**
 * Turns an embed link that sits alone on its own line in the article body into
 * the real embed: X/Twitter, Instagram, Threads (official scripts), Facebook,
 * Vimeo and Dailymotion (iframes). Providers and URL rules: lib/embeds.ts.
 * Each network's script loads only when a story has one of its posts. The
 * networks set tracking cookies, so embeds load only after the reader accepts
 * cookies; until then (and without JavaScript) the plain link stays: still
 * readable and clickable.
 */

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

function quote(className: string, attrs: Record<string, string>, href: string, text: string) {
  const bq = document.createElement("blockquote");
  bq.className = className;
  for (const [k, v] of Object.entries(attrs)) bq.setAttribute(k, v);
  const inner = document.createElement("a");
  inner.href = href;
  inner.textContent = text;
  bq.appendChild(inner);
  return wrap(bq);
}

export function SocialEmbeds({ selector = ".article-body" }: { selector?: string }) {
  const consent = useConsent("social");
  useEffect(() => {
    if (!consent) return;
    // The story body can be split into several blocks (e.g. around "यह भी पढ़ें").
    const roots = Array.from(document.querySelectorAll(selector));
    const links = roots
      .flatMap((r) => Array.from(r.querySelectorAll<HTMLAnchorElement>("p > a[href]")))
      .filter((a) => a.parentElement?.textContent?.trim() === a.textContent?.trim());

    const used = new Set<EmbedKind>();
    for (const a of links) {
      const kind = embedKind(a.href);
      if (!kind || kind === "youtube") continue;
      const p = a.parentElement!;
      const url = kind === "facebook" ? a.href : a.href.split("?")[0];

      if (kind === "x") {
        const tw = url.replace(/:\/\/(www\.|mobile\.)?x\.com\//, "://twitter.com/");
        p.replaceWith(quote("twitter-tweet", { "data-dnt": "true" }, tw, url));
      } else if (kind === "instagram") {
        const permalink = url.endsWith("/") ? url : `${url}/`;
        p.replaceWith(quote("instagram-media", { "data-instgrm-permalink": permalink, "data-instgrm-version": "14" }, url, "Instagram पर देखें"));
      } else if (kind === "threads") {
        p.replaceWith(quote("text-post-media", { "data-text-post-permalink": url }, url, "Threads पर देखें"));
      } else {
        // Facebook / Vimeo / Dailymotion: the provider's own iframe player, no SDK.
        const frame = embedFrame(kind, url);
        if (!frame) continue;
        const f = document.createElement("iframe");
        f.src = frame.src;
        f.title = kind === "facebook" ? "Facebook पोस्ट" : "वीडियो";
        f.loading = "lazy";
        f.allow = "autoplay; clipboard-write; encrypted-media; picture-in-picture; web-share; fullscreen";
        f.setAttribute("allowfullscreen", "true");
        if (kind === "facebook") {
          f.className = frame.vertical ? "facebook-embed facebook-embed--video" : "facebook-embed";
          p.replaceWith(wrap(f));
        } else {
          p.replaceWith(f); // .article-body iframe: full width, 16:9
        }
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
