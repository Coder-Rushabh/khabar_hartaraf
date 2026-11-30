"use client";

import { useSyncExternalStore } from "react";

/**
 * The reader's cookie choice, kept in localStorage:
 *   "all"       — ads, analytics and social-media embeds may load
 *   "essential" — only what the site needs to work (theme, this choice, likes)
 *   missing     — not chosen yet: treated as "essential" and the banner shows
 */
export const CONSENT_KEY = "cookie-consent";
export type Consent = "all" | "essential";

/** Fired on window when the choice changes; detail is the new Consent. */
export const CONSENT_EVENT = "cookie-consent";
/** Fired on window to reopen the banner (footer → "कुकी सेटिंग"). */
export const CONSENT_OPEN_EVENT = "cookie-consent-open";

export function readConsent(): Consent | null {
  try {
    const v = localStorage.getItem(CONSENT_KEY);
    return v === "all" || v === "essential" ? v : null;
  } catch {
    return null; // storage blocked → nothing optional loads
  }
}

/** useSyncExternalStore subscription: fires when the choice changes here or in another tab. */
export function subscribeConsent(onChange: () => void) {
  window.addEventListener(CONSENT_EVENT, onChange);
  window.addEventListener("storage", onChange); // choice made in another tab
  return () => {
    window.removeEventListener(CONSENT_EVENT, onChange);
    window.removeEventListener("storage", onChange);
  };
}

/** True only once the reader has accepted optional cookies (always false on the server). */
export function useConsent() {
  return useSyncExternalStore(
    subscribeConsent,
    () => readConsent() === "all",
    () => false,
  );
}
