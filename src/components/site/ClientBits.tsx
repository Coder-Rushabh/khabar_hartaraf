"use client";

import { useEffect, useState } from "react";
import { FacebookIcon, MoonIcon, ShareIcon, SunIcon, TelegramIcon, WhatsappIcon, XIcon } from "./icons";
import { SITE_URL, getSupabaseEnv } from "@/lib/supabase/env";

/** Today's date — rendered on the client so the page shell stays static. */
export function TodayDate() {
  const [text, setText] = useState("");
  useEffect(() => {
    setText(
      new Intl.DateTimeFormat("hi-IN", {
        weekday: "long",
        day: "numeric",
        month: "long",
        year: "numeric",
        timeZone: "Asia/Kolkata",
      }).format(new Date()),
    );
  }, []);
  return <span className="min-w-40 tabular-nums">{text}</span>;
}

export function ThemeToggle() {
  const [dark, setDark] = useState<boolean | null>(null);
  useEffect(() => setDark(document.documentElement.classList.contains("dark")), []);

  function toggle() {
    const next = !document.documentElement.classList.contains("dark");
    document.documentElement.classList.toggle("dark", next);
    localStorage.setItem("theme", next ? "dark" : "light");
    setDark(next);
  }

  return (
    <button
      type="button"
      onClick={toggle}
      aria-label={dark ? "लाइट मोड" : "डार्क मोड"}
      className="hit-slop grid size-8 place-items-center rounded-full transition hover:bg-line hover:text-ink"
    >
      {dark ? <SunIcon /> : <MoonIcon />}
    </button>
  );
}

/**
 * Counts one view per article per browser session. Calls the RPC over plain
 * fetch: this file is in the header on every page, and importing the Supabase
 * client here would ship ~70 KB of library JS to every visitor.
 */
export function ViewTracker({ articleId }: { articleId: string }) {
  useEffect(() => {
    const key = `viewed:${articleId}`;
    if (sessionStorage.getItem(key)) return;
    sessionStorage.setItem(key, "1");
    const env = getSupabaseEnv();
    if (!env) return;
    fetch(`${env.url}/rest/v1/rpc/news_increment_views`, {
      method: "POST",
      headers: { apikey: env.key, "Content-Type": "application/json" },
      body: JSON.stringify({ article_id: articleId }),
      keepalive: true,
    }).catch(() => {});
  }, [articleId]);
  return null;
}

/**
 * Share buttons. `hashtags` are the story's social-media hashtags (not website
 * tags): added to the WhatsApp / X / Telegram caption, and the first one to
 * Facebook (which takes a single hashtag).
 */
export function ShareBar({ title, path, hashtags = [] }: { title: string; path: string; hashtags?: string[] }) {
  const [copied, setCopied] = useState(false);
  // Always the main site, whatever address the page was opened on.
  const url = () => new URL(path, SITE_URL).toString();
  const tagLine = hashtags.map((h) => `#${h}`).join(" ");
  const caption = tagLine ? `${title}
${tagLine}` : title;
  const text = () => encodeURIComponent(`${caption}
${url()}`);
  const go = (href: string) => window.open(href, "_blank", "noopener,noreferrer");

  async function copy() {
    try {
      await navigator.clipboard.writeText(url());
    } catch {
      /* clipboard blocked – ignore */
    }
    setCopied(true);
    setTimeout(() => setCopied(false), 1800);
  }

  // 44px tap targets; WhatsApp first (it matters most in India).
  const btn = "grid size-11 place-items-center rounded-full text-white transition hover:opacity-90 focus-visible:outline-2 focus-visible:outline-offset-2";
  return (
    <div className="flex flex-wrap items-center gap-2" role="group" aria-label="शेयर करें">
      <button type="button" aria-label="WhatsApp पर शेयर करें" className={`${btn} bg-[#15803d]`} onClick={() => go(`https://wa.me/?text=${text()}`)}>
        <WhatsappIcon width={22} height={22} />
      </button>
      <button type="button" aria-label="Facebook पर शेयर करें" className={`${btn} bg-[#1877f2]`} onClick={() => go(`https://www.facebook.com/sharer/sharer.php?u=${encodeURIComponent(url())}${hashtags[0] ? `&hashtag=${encodeURIComponent(`#${hashtags[0]}`)}` : ""}`)}>
        <FacebookIcon width={20} height={20} />
      </button>
      <button type="button" aria-label="X पर शेयर करें" className={`${btn} bg-black`} onClick={() => go(`https://x.com/intent/post?text=${text()}`)}>
        <XIcon width={18} height={18} />
      </button>
      <button type="button" aria-label="Telegram पर शेयर करें" className={`${btn} bg-[#229ed9]`} onClick={() => go(`https://t.me/share/url?url=${encodeURIComponent(url())}&text=${encodeURIComponent(caption)}`)}>
        <TelegramIcon width={20} height={20} />
      </button>
      <button type="button" onClick={copy} aria-live="polite" className="inline-flex h-11 items-center gap-1.5 rounded-full border border-line px-4 text-sm font-semibold hover:border-brand">
        <ShareIcon width={16} height={16} /> {copied ? "लिंक कॉपी हुआ ✓" : "लिंक कॉपी"}
      </button>
    </div>
  );
}
