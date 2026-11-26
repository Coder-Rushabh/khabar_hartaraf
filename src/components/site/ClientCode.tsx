"use client";

import { useEffect, useRef, useState } from "react";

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

/** True once the reader accepted all cookies in the consent bar. */
function useConsent() {
  const [ok, setOk] = useState(false);
  useEffect(() => {
    try {
      if (localStorage.getItem("cookie-consent") === "all") setOk(true);
    } catch {}
    const on = (e: Event) => setOk((e as CustomEvent).detail === "all");
    window.addEventListener("cookie-consent", on);
    return () => window.removeEventListener("cookie-consent", on);
  }, []);
  return ok;
}

/** Ad code from Admin → Ad slots (loaded only after cookie consent). */
export function AdCode({ html }: { html: string }) {
  const ref = useRef<HTMLDivElement>(null);
  const consent = useConsent();
  useEffect(() => {
    if (consent && ref.current) mountHtml(ref.current, html);
  }, [consent, html]);
  return <div ref={ref} className="size-full" />;
}

/** Google Analytics + custom tracking code from Admin → Site settings (after consent). */
export function TrackingCodes({ gaId, headCode }: { gaId: string | null; headCode: string | null }) {
  const consent = useConsent();
  useEffect(() => {
    if (!consent) return;
    if (gaId && !document.getElementById("ga4-src")) {
      const src = document.createElement("script");
      src.id = "ga4-src";
      src.async = true;
      src.src = `https://www.googletagmanager.com/gtag/js?id=${encodeURIComponent(gaId)}`;
      document.head.appendChild(src);
      const init = document.createElement("script");
      init.text = `window.dataLayer=window.dataLayer||[];function gtag(){dataLayer.push(arguments)}gtag('js',new Date());gtag('config',${JSON.stringify(gaId)});`;
      document.head.appendChild(init);
    }
    if (headCode && !document.getElementById("custom-head-code")) {
      const holder = document.createElement("div");
      holder.id = "custom-head-code";
      holder.hidden = true;
      document.body.appendChild(holder);
      mountHtml(holder, headCode);
    }
  }, [consent, gaId, headCode]);
  return null;
}
