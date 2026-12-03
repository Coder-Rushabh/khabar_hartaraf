"use client";

import Image from "next/image";
import { useEffect, useState } from "react";
import { CONSENT_EVENT, readConsent } from "@/lib/consent";

/** "dismissed" (reader said no) or "installed". Once set, the popup never shows again. */
const STORAGE_KEY = "install-prompt";
/** Reader time on the site before the popup appears, so it doesn't interrupt the first read. */
const DELAY_MS = 8000;

type BeforeInstallPromptEvent = Event & {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed" }>;
};
declare global {
  interface Window {
    __installPrompt?: BeforeInstallPromptEvent; // caught early by the script in app/layout.tsx
  }
}

function saved() {
  try {
    return localStorage.getItem(STORAGE_KEY);
  } catch {
    return "blocked"; // storage blocked: we couldn't remember a "no", so don't ask at all
  }
}
function remember(v: "dismissed" | "installed") {
  try {
    localStorage.setItem(STORAGE_KEY, v);
  } catch {}
}

const isStandalone = () =>
  window.matchMedia("(display-mode: standalone)").matches || (navigator as { standalone?: boolean }).standalone === true;

/** iPhone / iPad Safari: no install API, so the popup explains Share → Add to Home Screen. */
const isIosSafari = () => {
  const ua = navigator.userAgent;
  const ios = /iPad|iPhone|iPod/.test(ua) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
  return ios && /Safari/.test(ua) && !/CriOS|FxiOS|EdgiOS|OPiOS/.test(ua);
};

/**
 * "Install the app" popup.
 * - Chrome / Edge / Samsung (Android + desktop): uses the browser's install offer; the button opens the real install dialog.
 * - iOS Safari: shows how to add it to the home screen.
 * Shown once the cookie choice is made and after a few seconds on the site. "अभी नहीं" or ✕ saves
 * "dismissed" in localStorage and it never shows again; installing saves "installed".
 */
export function InstallPrompt() {
  const [mode, setMode] = useState<"prompt" | "ios" | null>(null);

  useEffect(() => {
    if (saved() || isStandalone()) return;
    let timer: ReturnType<typeof setTimeout> | undefined;

    const tryShow = () => {
      if (timer || saved() || readConsent() === null) return; // wait for the cookie bar to be answered
      const kind = window.__installPrompt ? "prompt" : isIosSafari() ? "ios" : null;
      if (!kind) return; // browser can't install (yet) — "install-available" will call again
      timer = setTimeout(() => setMode(kind), DELAY_MS);
    };
    const onInstalled = () => {
      remember("installed");
      setMode(null);
    };

    tryShow();
    window.addEventListener("install-available", tryShow);
    window.addEventListener(CONSENT_EVENT, tryShow);
    window.addEventListener("appinstalled", onInstalled);
    return () => {
      clearTimeout(timer);
      window.removeEventListener("install-available", tryShow);
      window.removeEventListener(CONSENT_EVENT, tryShow);
      window.removeEventListener("appinstalled", onInstalled);
    };
  }, []);

  if (!mode) return null;

  const notNow = () => {
    remember("dismissed");
    setMode(null);
  };
  const install = async () => {
    const e = window.__installPrompt;
    if (!e) return notNow();
    window.__installPrompt = undefined; // an install offer can be used only once
    await e.prompt();
    const { outcome } = await e.userChoice;
    remember(outcome === "accepted" ? "installed" : "dismissed");
    setMode(null);
  };

  const btn = "min-h-11 flex-1 rounded-full px-4 font-semibold sm:flex-none";
  return (
    <div
      role="dialog"
      aria-labelledby="install-title"
      aria-describedby="install-text"
      className="fixed inset-x-2 bottom-[calc(68px+env(safe-area-inset-bottom))] z-40 mx-auto max-w-md rounded-lg border border-line bg-surface p-4 text-sm shadow-lg md:inset-x-auto md:right-4 md:bottom-[calc(1rem+env(safe-area-inset-bottom))]"
    >
      <button
        type="button"
        onClick={notNow}
        aria-label="बंद करें"
        className="absolute right-1 top-1 grid size-10 place-items-center rounded-full text-muted hover:text-ink"
      >
        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" aria-hidden>
          <path d="M6 6l12 12M18 6 6 18" />
        </svg>
      </button>
      <div className="flex items-start gap-3 pr-8">
        <Image src="/brand/icon-192.png" alt="" width={48} height={48} className="size-12 shrink-0 rounded-xl" />
        <div className="min-w-0">
          <p id="install-title" className="text-base font-extrabold">खबर हरतरफ ऐप इंस्टॉल करें</p>
          {mode === "prompt" ? (
            <p id="install-text" className="mt-0.5 text-muted">होम स्क्रीन से एक टैप में ताज़ा खबरें — तेज़, हल्का और बिना ऐप स्टोर के।</p>
          ) : (
            <p id="install-text" className="mt-0.5 text-muted">
              नीचे{" "}
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className="inline -mt-1" aria-label="शेयर">
                <path d="M12 3v12M7 8l5-5 5 5M5 12v8h14v-8" />
              </svg>{" "}
              <b>शेयर</b> बटन दबाएँ, फिर <b>“होम स्क्रीन पर जोड़ें”</b> चुनें।
            </p>
          )}
        </div>
      </div>
      <div className="mt-3 flex gap-2 sm:justify-end">
        <button type="button" onClick={notNow} className={`${btn} border border-line`}>
          अभी नहीं
        </button>
        {mode === "prompt" ? (
          <button type="button" onClick={install} className={`${btn} bg-brand text-white`}>
            इंस्टॉल करें
          </button>
        ) : (
          <button type="button" onClick={notNow} className={`${btn} bg-brand text-white`}>
            ठीक है
          </button>
        )}
      </div>
    </div>
  );
}
