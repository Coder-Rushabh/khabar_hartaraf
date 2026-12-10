"use client";

import Link from "next/link";
import { useEffect, useId, useState, useSyncExternalStore } from "react";
import {
  CONSENT_OPEN_EVENT,
  CONSENT_PURPOSES,
  FULL_CONSENT,
  NO_CONSENT,
  readConsent,
  saveConsent,
  subscribeConsent,
  type Consent,
  type ConsentPurpose,
} from "@/lib/consent";

/** First-party cookies each purpose's scripts set once they have loaded. */
const PURPOSE_COOKIES: Record<ConsentPurpose, RegExp> = {
  analytics: /^(_ga|_gid|_gat|_clck|_clsk)/,
  ads: /^(__gads|__gpi|__eoi|_gcl_|_fbp)/,
  social: /^$/, // embeds set cookies on their own domains only
};

const PURPOSE_TEXT: Record<ConsentPurpose, { title: string; body: string }> = {
  analytics: {
    title: "एनालिटिक्स",
    body: "Google Analytics से हम जानते हैं कि कौन-सी खबरें पढ़ी जा रही हैं, ताकि साइट बेहतर बने।",
  },
  ads: {
    title: "विज्ञापन",
    body: "Google AdSense और दूसरे विज्ञापन, जिनसे यह साइट मुफ़्त चलती है। ये आपकी रुचि के अनुसार विज्ञापन दिखा सकते हैं।",
  },
  social: {
    title: "सोशल मीडिया पोस्ट",
    body: "खबरों में X, Instagram, Facebook और Threads की पोस्ट। बंद रखने पर इनकी जगह सिर्फ़ लिंक दिखेगा।",
  },
};

function clearCookies(re: RegExp) {
  const host = location.hostname;
  const domains = ["", host, `.${host}`, `.${host.split(".").slice(-2).join(".")}`];
  for (const part of document.cookie.split(";")) {
    const name = part.split("=")[0].trim();
    if (!name || !re.test(name)) continue;
    for (const d of domains) {
      document.cookie = `${name}=; Max-Age=0; path=/${d ? `; domain=${d}` : ""}`;
    }
  }
}

/**
 * Small, non-blocking consent bar (sits above the mobile bottom nav), with a
 * settings view for each optional purpose. "Accept" and "Reject" look exactly
 * alike, and nothing optional loads until the reader allows it.
 */
export function CookieConsent() {
  // Hidden on the server; on the client, shown until a choice is saved.
  const chosen = useSyncExternalStore(subscribeConsent, () => readConsent() !== null, () => true);
  const [dismissed, setDismissed] = useState(false); // chose this visit (also when storage is blocked)
  const [open, setOpen] = useState(false); // footer → "कुकी सेटिंग"
  const [settings, setSettings] = useState(false);
  const [draft, setDraft] = useState<Consent>(NO_CONSENT);
  const headingId = useId();

  useEffect(() => {
    const show = () => {
      setDraft(readConsent() ?? NO_CONSENT);
      setSettings(true);
      setOpen(true);
    };
    window.addEventListener(CONSENT_OPEN_EVENT, show);
    return () => window.removeEventListener(CONSENT_OPEN_EVENT, show);
  }, []);

  if (!open && (chosen || dismissed)) return null;

  const choose = (next: Consent) => {
    const before = readConsent() ?? NO_CONSENT;
    saveConsent(next);
    setDismissed(true);
    setOpen(false);
    setSettings(false);
    const withdrawn = CONSENT_PURPOSES.filter((p) => before[p] && !next[p]);
    if (withdrawn.length) {
      // Scripts that already ran can't be unloaded: remove their cookies and
      // reload the page without them.
      for (const p of withdrawn) clearCookies(PURPOSE_COOKIES[p]);
      location.reload();
    }
  };

  // Both choices look identical: neither is nudged.
  const btn = "min-h-11 flex-1 rounded-full border-2 border-brand px-4 font-semibold text-brand sm:flex-none";
  return (
    <div
      role="region"
      aria-labelledby={headingId}
      className="fixed inset-x-2 bottom-[calc(68px+env(safe-area-inset-bottom))] z-40 mx-auto max-h-[calc(100dvh-96px)] max-w-2xl overflow-y-auto rounded-lg border border-line bg-surface p-3 text-sm shadow-lg md:bottom-[calc(1rem+env(safe-area-inset-bottom))]"
    >
      <h2 id={headingId} className="sr-only">कुकी सहमति</h2>
      {!settings ? (
        <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
          <p className="min-w-0 flex-1">
            ज़रूरी कुकीज़ के अलावा, आपकी अनुमति से ही हम विज्ञापन, एनालिटिक्स और सोशल-मीडिया पोस्ट (X, Instagram, Facebook) लोड करेंगे।
            आप फ़ुटर में “कुकी सेटिंग” से कभी भी अपनी पसंद बदल सकते हैं।{" "}
            <Link href="/cookie-policy" className="font-semibold text-brand underline">कुकी नीति</Link>
          </p>
          <div className="flex w-full flex-wrap gap-2 sm:w-auto">
            <button type="button" onClick={() => choose(NO_CONSENT)} className={btn}>
              अस्वीकार करें
            </button>
            <button
              type="button"
              onClick={() => {
                setDraft(readConsent() ?? NO_CONSENT);
                setSettings(true);
              }}
              className={btn}
            >
              सेटिंग
            </button>
            <button type="button" onClick={() => choose(FULL_CONSENT)} className={btn}>
              सभी स्वीकार करें
            </button>
          </div>
        </div>
      ) : (
        <form
          onSubmit={(e) => {
            e.preventDefault();
            choose(draft);
          }}
        >
          <div className="flex items-center justify-between gap-4">
            <p className="font-bold">कुकी सेटिंग</p>
            {(chosen || dismissed) && (
              <button
                type="button"
                onClick={() => setOpen(false)}
                aria-label="बंद करें"
                className="grid size-11 place-items-center rounded-full text-lg text-muted hover:text-brand"
              >
                ✕
              </button>
            )}
          </div>
          <ul className="mt-2 divide-y divide-line">
            <li className="flex items-start justify-between gap-4 py-2.5">
              <span>
                <span className="block font-semibold">ज़रूरी</span>
                <span className="text-muted">थीम, आपकी यह पसंद और लाइक जैसी चीज़ें, जिनके बिना साइट ठीक से नहीं चलेगी।</span>
              </span>
              <span className="shrink-0 pt-0.5 text-xs font-semibold text-muted">हमेशा चालू</span>
            </li>
            {CONSENT_PURPOSES.map((p) => (
              <li key={p}>
                <label className="flex cursor-pointer items-start justify-between gap-4 py-2.5">
                  <span>
                    <span className="block font-semibold">{PURPOSE_TEXT[p].title}</span>
                    <span className="text-muted">{PURPOSE_TEXT[p].body}</span>
                  </span>
                  <input
                    type="checkbox"
                    role="switch"
                    checked={draft[p]}
                    onChange={(e) => setDraft({ ...draft, [p]: e.target.checked })}
                    className="mt-1 size-5 shrink-0 accent-brand"
                  />
                </label>
              </li>
            ))}
          </ul>
          <div className="mt-2 flex flex-wrap items-center gap-2">
            <button type="button" onClick={() => choose(NO_CONSENT)} className={btn}>
              सभी अस्वीकार करें
            </button>
            <button type="submit" className={btn}>
              पसंद सेव करें
            </button>
            <button type="button" onClick={() => choose(FULL_CONSENT)} className={btn}>
              सभी स्वीकार करें
            </button>
            <Link href="/cookie-policy" className="ml-auto font-semibold text-brand underline">कुकी नीति</Link>
          </div>
        </form>
      )}
    </div>
  );
}

/** Footer link that opens the cookie settings so the reader can change or withdraw their choice. */
export function CookieSettingsButton({ className }: { className?: string }) {
  return (
    <button type="button" className={className} onClick={() => window.dispatchEvent(new Event(CONSENT_OPEN_EVENT))}>
      कुकी सेटिंग
    </button>
  );
}
