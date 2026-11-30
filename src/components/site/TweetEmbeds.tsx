"use client";

import { useEffect } from "react";

declare global {
  interface Window {
    twttr?: { widgets?: { load: (el?: Element) => void } };
  }
}

/**
 * Turns a tweet link that sits alone on its own line inside the article body
 * into an embedded tweet. The X script loads only when a story actually has one.
 */
export function TweetEmbeds({ selector = ".article-body" }: { selector?: string }) {
  useEffect(() => {
    // The story body can be split into several blocks (e.g. around "यह भी पढ़ें").
    const roots = Array.from(document.querySelectorAll(selector));
    if (roots.length === 0) return;
    const links = roots.flatMap((r) => Array.from(r.querySelectorAll<HTMLAnchorElement>("p > a[href]"))).filter(
      (a) =>
        /^https:\/\/(x|twitter)\.com\/[^/]+\/status\/\d+/.test(a.href) &&
        a.parentElement?.textContent?.trim() === a.textContent?.trim(),
    );
    if (links.length === 0) return;

    for (const a of links) {
      const bq = document.createElement("blockquote");
      bq.className = "twitter-tweet";
      bq.setAttribute("data-dnt", "true");
      const inner = document.createElement("a");
      inner.href = a.href.replace("://x.com/", "://twitter.com/");
      inner.textContent = a.href;
      bq.appendChild(inner);
      a.parentElement!.replaceWith(bq);
    }

    if (window.twttr?.widgets) {
      for (const r of roots) window.twttr.widgets.load(r);
    } else if (!document.getElementById("twitter-wjs")) {
      const s = document.createElement("script");
      s.id = "twitter-wjs";
      s.src = "https://platform.twitter.com/widgets.js";
      s.async = true;
      document.body.appendChild(s);
    }
  }, [selector]);
  return null;
}
