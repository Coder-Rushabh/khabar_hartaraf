"use client";

import { useEffect, useRef } from "react";
import { useConsent } from "@/lib/consent";

/** Insert HTML and make any <script> tags in it actually run (innerHTML alone won't). */
function mountHtml(target: HTMLElement, html: string) {
  target.innerHTML = html;
  target.querySelectorAll("script").forEach((old) => {
    const s = document.createElement("script");
    for (const a of Array.from(old.attributes)) s.setAttribute(a.name, a.value);
    s.text = old.text;
    old.replaceWith(s);
  });
}

/** Ad code from Admin → Ad slots (loaded only after cookie consent). */
export function AdCode({ html }: { html: string }) {
  const ref = useRef<HTMLDivElement>(null);
  const consent = useConsent("ads");
  useEffect(() => {
    if (consent && ref.current) mountHtml(ref.current, html);
  }, [consent, html]);
  return <div ref={ref} className="size-full" />;
}

/**
 * Google Analytics + custom tracking code from Admin → Site settings, loaded only
 * once the reader allows analytics. GA gets Google Consent Mode v2 signals that
 * match the reader's choices, so it never uses ad storage they turned down.
 */
export function TrackingCodes({ gaId, headCode }: { gaId: string | null; headCode: string | null }) {
  const consent = useConsent("analytics");
  const ads = useConsent("ads");
  useEffect(() => {
    if (!consent) return;
    if (gaId && !document.getElementById("ga4-src")) {
      const src = document.createElement("script");
      src.id = "ga4-src";
      src.async = true;
      src.src = `https://www.googletagmanager.com/gtag/js?id=${encodeURIComponent(gaId)}`;
      document.head.appendChild(src);
      const init = document.createElement("script");
      const g = (on: boolean) => JSON.stringify(on ? "granted" : "denied");
      init.text =
        `window.dataLayer=window.dataLayer||[];function gtag(){dataLayer.push(arguments)}` +
        `gtag('consent','default',{analytics_storage:'granted',ad_storage:${g(ads)},ad_user_data:${g(ads)},ad_personalization:${g(ads)}});` +
        `gtag('js',new Date());gtag('config',${JSON.stringify(gaId)});`;
      document.head.appendChild(init);
    }
    // Custom code may hold any tracker (e.g. a Meta pixel): it needs both analytics and ads allowed.
    if (headCode && ads && !document.getElementById("custom-head-code")) {
      const holder = document.createElement("div");
      holder.id = "custom-head-code";
      holder.hidden = true;
      document.body.appendChild(holder);
      mountHtml(holder, headCode);
    }
  }, [consent, ads, gaId, headCode]);
  useEffect(() => {
    if (!consent) return;
    const w = window as unknown as { gtag?: (...a: unknown[]) => void };
    const v = ads ? "granted" : "denied";
    w.gtag?.("consent", "update", { ad_storage: v, ad_user_data: v, ad_personalization: v });
  }, [consent, ads]);
  return null;
}

/**
 * Google AdSense library — loaded only after the reader allows ads.
 * (AdSense's site check uses the google-adsense-account meta tag and ads.txt,
 * which don't need the script.)
 */
export function AdSenseLoader({ client }: { client: string }) {
  const consent = useConsent("ads");
  useEffect(() => {
    if (!consent || document.getElementById("adsense-src")) return;
    const s = document.createElement("script");
    s.id = "adsense-src";
    s.async = true;
    s.crossOrigin = "anonymous";
    s.src = `https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=${encodeURIComponent(client)}`;
    document.head.appendChild(s);
  }, [consent, client]);
  return null;
}
