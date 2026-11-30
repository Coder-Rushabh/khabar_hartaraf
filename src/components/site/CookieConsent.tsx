"use client";

import Link from "next/link";
import { useEffect, useState, useSyncExternalStore } from "react";
import { CONSENT_EVENT, CONSENT_KEY, CONSENT_OPEN_EVENT, readConsent, subscribeConsent, type Consent } from "@/lib/consent";

/** First-party cookies that Google Ads / Analytics and Meta set once they have loaded. */
const TRACKING_COOKIE = /^(_ga|_gid|_gat|__gads|__gpi|__eoi|_gcl_|_fbp)/;

function clearTrackingCookies() {
  const host = location.hostname;
  const domains = ["", host, `.${host}`, `.${host.split(".").slice(-2).join(".")}`];
  for (const part of document.cookie.split(";")) {
    const name = part.split("=")[0].trim();
    if (!TRACKING_COOKIE.test(name)) continue;
    for (const d of domains) {
      document.cookie = `${name}=; Max-Age=0; path=/${d ? `; domain=${d}` : ""}`;
    }
  }
}

/**
 * Small, non-blocking consent bar (sits above the mobile bottom nav).
 * "Accept" and "Reject" look exactly alike, and nothing optional
 * (ads, analytics, social embeds) loads until the reader accepts.
 */
export function CookieConsent() {
  // Hidden on the server; on the client, shown until a choice is saved.
  const chosen = useSyncExternalStore(subscribeConsent, () => readConsent() !== null, () => true);
  const [dismissed, setDismissed] = useState(false); // chose this visit (also when storage is blocked)
  const [reopened, setReopened] = useState(false); // footer → "कुकी सेटिंग"
  useEffect(() => {
    const open = () => setReopened(true);
    window.addEventListener(CONSENT_OPEN_EVENT, open);
    return () => window.removeEventListener(CONSENT_OPEN_EVENT, open);
  }, []);

  if (!reopened && (chosen || dismissed)) return null;
  const choose = (v: Consent) => {
    const before = readConsent();
    try {
      localStorage.setItem(CONSENT_KEY, v);
    } catch {}
    setDismissed(true);
    setReopened(false);
    if (before === "all" && v === "essential") {
      // Withdrawing consent: scripts that already ran can't be unloaded, so
      // remove their cookies and reload the page without them.
      clearTrackingCookies();
      location.reload();
      return;
    }
    window.dispatchEvent(new CustomEvent(CONSENT_EVENT, { detail: v }));
  };

  // Both choices look identical: neither is nudged.
  const btn = "min-h-11 flex-1 rounded-full border-2 border-brand px-4 font-semibold text-brand sm:flex-none";
  return (
    <div
      role="region"
      aria-label="कुकी सहमति"
      className="fixed inset-x-2 bottom-[calc(68px+env(safe-area-inset-bottom))] z-40 mx-auto flex max-w-2xl flex-wrap items-center gap-x-4 gap-y-2 rounded-lg border border-line bg-surface p-3 text-sm shadow-lg md:bottom-[calc(1rem+env(safe-area-inset-bottom))]"
    >
      <p className="min-w-0 flex-1">
        ज़रूरी कुकीज़ के अलावा, आपकी अनुमति से ही हम विज्ञापन, एनालिटिक्स और सोशल-मीडिया पोस्ट (X, Instagram, Facebook) लोड करेंगे।
        आप फ़ुटर में “कुकी सेटिंग” से कभी भी अपनी पसंद बदल सकते हैं।{" "}
        <Link href="/cookie-policy" className="font-semibold text-brand underline">कुकी नीति</Link>
      </p>
      <div className="flex w-full gap-2 sm:w-auto">
        <button type="button" onClick={() => choose("essential")} className={btn}>
          अस्वीकार करें
        </button>
        <button type="button" onClick={() => choose("all")} className={btn}>
          स्वीकार करें
        </button>
      </div>
    </div>
  );
}

/** Footer link that reopens the consent bar so the reader can change or withdraw their choice. */
export function CookieSettingsButton({ className }: { className?: string }) {
  return (
    <button type="button" className={className} onClick={() => window.dispatchEvent(new Event(CONSENT_OPEN_EVENT))}>
      कुकी सेटिंग
    </button>
  );
}
