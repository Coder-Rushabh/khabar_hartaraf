"use client";

import { useEffect, useState } from "react";
import { MoonIcon, ShareIcon, SunIcon } from "./icons";
import { getBrowserClient } from "@/lib/supabase/browser";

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
      className="grid size-7 place-items-center rounded-full transition hover:bg-white/15"
    >
      {dark ? <SunIcon /> : <MoonIcon />}
    </button>
  );
}

/** Counts one view per article per browser session. */
export function ViewTracker({ articleId }: { articleId: string }) {
  useEffect(() => {
    const key = `viewed:${articleId}`;
    if (sessionStorage.getItem(key)) return;
    sessionStorage.setItem(key, "1");
    getBrowserClient()?.rpc("news_increment_views", { article_id: articleId });
  }, [articleId]);
  return null;
}

export function ShareBar({ title, path }: { title: string; path: string }) {
  const [copied, setCopied] = useState(false);

  function url() {
    return new URL(path, window.location.origin).toString();
  }

  async function nativeShare() {
    if (navigator.share) {
      await navigator.share({ title, url: url() }).catch(() => {});
    } else {
      await navigator.clipboard.writeText(url());
      setCopied(true);
      setTimeout(() => setCopied(false), 1500);
    }
  }

  function open(base: string) {
    window.open(base + encodeURIComponent(`${title} ${url()}`), "_blank", "noopener,noreferrer");
  }

  const btn = "rounded-full px-3 py-1.5 text-sm font-semibold text-white transition hover:opacity-90";
  return (
    <div className="flex flex-wrap items-center gap-2">
      <button type="button" className={`${btn} bg-[#25d366]`} onClick={() => open("https://wa.me/?text=")}>
        WhatsApp
      </button>
      <button type="button" className={`${btn} bg-[#1877f2]`} onClick={() => window.open(`https://www.facebook.com/sharer/sharer.php?u=${encodeURIComponent(url())}`, "_blank", "noopener,noreferrer")}>
        Facebook
      </button>
      <button type="button" className={`${btn} bg-black`} onClick={() => open("https://x.com/intent/post?text=")}>
        X
      </button>
      <button type="button" onClick={nativeShare} className="inline-flex items-center gap-1.5 rounded-full border border-line px-3 py-1.5 text-sm font-semibold">
        <ShareIcon width={15} height={15} /> {copied ? "लिंक कॉपी हुआ" : "शेयर"}
      </button>
    </div>
  );
}
