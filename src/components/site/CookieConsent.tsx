"use client";

import Link from "next/link";
import { useEffect, useState } from "react";

const KEY = "cookie-consent";

/** Small, non-blocking consent bar (sits above the mobile bottom nav). */
export function CookieConsent() {
  const [show, setShow] = useState(false);
  useEffect(() => {
    try {
      if (!localStorage.getItem(KEY)) setShow(true);
    } catch {
      /* storage blocked */
    }
  }, []);

  if (!show) return null;
  const choose = (v: "all" | "essential") => {
    try {
      localStorage.setItem(KEY, v);
    } catch {}
    setShow(false);
    window.dispatchEvent(new CustomEvent("cookie-consent", { detail: v }));
  };

  return (
    <div
      role="region"
      aria-label="कुकी सूचना"
      className="fixed inset-x-2 bottom-[68px] z-40 mx-auto flex max-w-2xl flex-wrap items-center gap-x-4 gap-y-2 rounded-lg border border-line bg-surface p-3 text-sm shadow-lg md:bottom-4"
    >
      <p className="min-w-0 flex-1">
        हम अनुभव बेहतर करने और विज्ञापनों के लिए कुकीज़ का उपयोग करते हैं।{" "}
        <Link href="/privacy-policy" className="font-semibold text-brand underline">और जानें</Link>
      </p>
      <div className="flex gap-2">
        <button onClick={() => choose("essential")} className="min-h-11 rounded-full border border-line px-4 font-semibold">
          सिर्फ़ ज़रूरी
        </button>
        <button onClick={() => choose("all")} className="min-h-11 rounded-full bg-brand px-4 font-semibold text-white">
          ठीक है
        </button>
      </div>
    </div>
  );
}
