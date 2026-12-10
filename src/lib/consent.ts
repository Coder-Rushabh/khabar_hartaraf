"use client";

import { useSyncExternalStore } from "react";

/**
 * The reader's cookie choices, kept in localStorage as JSON, one switch per
 * optional purpose. Essential storage (theme, this choice, likes) is always on.
 *   analytics — Google Analytics and the custom tracking code (Admin → Site settings)
 *   ads       — AdSense and the ad slots (Admin → Ad slots)
 *   social    — X / Instagram / Facebook / Threads embeds inside stories
 * Missing = not chosen yet: everything optional stays off and the banner shows.
 */
export const CONSENT_KEY = "cookie-consent";
export const CONSENT_PURPOSES = ["analytics", "ads", "social"] as const;
export type ConsentPurpose = (typeof CONSENT_PURPOSES)[number];
export type Consent = Record<ConsentPurpose, boolean>;

export const NO_CONSENT: Consent = { analytics: false, ads: false, social: false };
export const FULL_CONSENT: Consent = { analytics: true, ads: true, social: true };

/** Fired on window when the choice changes; detail is the new Consent. */
export const CONSENT_EVENT = "cookie-consent";
/** Fired on window to open the settings (footer → "कुकी सेटिंग"). */
export const CONSENT_OPEN_EVENT = "cookie-consent-open";

function parse(raw: string | null): Consent | null {
  if (raw === null) return null;
  if (raw === "all") return FULL_CONSENT; // choices saved before per-purpose settings
  if (raw === "essential") return NO_CONSENT;
  try {
    const v = JSON.parse(raw) as Partial<Consent>;
    return { analytics: v.analytics === true, ads: v.ads === true, social: v.social === true };
  } catch {
    return null; // unreadable → ask again
  }
}

/** The saved choice, or null when the reader hasn't chosen (or storage is blocked). */
export function readConsent(): Consent | null {
  try {
    return parse(localStorage.getItem(CONSENT_KEY));
  } catch {
    return null; // storage blocked → nothing optional loads
  }
}

/** Saves the choice and tells every listener on this page; returns false if storage is blocked. */
export function saveConsent(c: Consent) {
  let saved = true;
  try {
    localStorage.setItem(CONSENT_KEY, JSON.stringify(c));
  } catch {
    saved = false;
  }
  window.dispatchEvent(new CustomEvent(CONSENT_EVENT, { detail: c }));
  return saved;
}

/** useSyncExternalStore subscription: fires when the choice changes here or in another tab. */
export function subscribeConsent(onChange: () => void) {
  const onStorage = (e: StorageEvent) => {
    if (e.key === null || e.key === CONSENT_KEY) onChange();
  };
  window.addEventListener(CONSENT_EVENT, onChange);
  window.addEventListener("storage", onStorage); // choice made in another tab
  return () => {
    window.removeEventListener(CONSENT_EVENT, onChange);
    window.removeEventListener("storage", onStorage);
  };
}

/**
 * True only once the reader has allowed this purpose (always false on the server).
 * A choice made only in memory (storage blocked) is passed in via the event, so
 * it also works for this visit — see `sessionConsent`.
 */
export function useConsent(purpose: ConsentPurpose) {
  return useSyncExternalStore(
    subscribeConsent,
    () => (readConsent() ?? sessionConsent)?.[purpose] === true,
    () => false,
  );
}

/** Choice for this page view when localStorage is blocked (private mode etc.). */
let sessionConsent: Consent | null = null;
if (typeof window !== "undefined") {
  window.addEventListener(CONSENT_EVENT, (e) => {
    sessionConsent = (e as CustomEvent<Consent>).detail ?? null;
  });
}
