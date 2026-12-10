"use client";

import { useEffect, useLayoutEffect, useRef, useState } from "react";

/**
 * Article body that starts as a preview — a fixed height with a fade and a
 * centred "और पढ़ें ▼" button — and expands inline on the same page.
 *
 * The full story is always in the HTML (only clipped visually), so search
 * engines index all of it. The button is a real link to #article-content:
 * without JavaScript, CSS (:target in globals.css) shows the whole story. Short stories that fit in the preview show in full
 * with no button. Links to a heading inside the hidden part (TOC, #anchors)
 * open it first.
 */
const PREVIEW_PX = 560; // visible height before "और पढ़ें"
const SLACK_PX = 160; // don't hide less than this — just show the whole story
const PREVIEW_STYLE = { maxHeight: PREVIEW_PX };

/** `long`: the server's guess (from the text length) so the first paint is already right. */
export function ExpandableArticle({ children, long }: { children: React.ReactNode; long: boolean }) {
  const box = useRef<HTMLDivElement>(null);
  const button = useRef<HTMLAnchorElement>(null);
  const [needed, setNeeded] = useState(long); // corrected by measuring once the page is live
  const [open, setOpen] = useState(false);

  // Measure: does the story need the preview at all? Re-check as images/embeds load.
  useLayoutEffect(() => {
    const el = box.current;
    if (!el) return;
    const check = () => setNeeded(el.scrollHeight > PREVIEW_PX + SLACK_PX);
    check();
    const ro = new ResizeObserver(check);
    for (const child of Array.from(el.children)) ro.observe(child);
    return () => ro.disconnect();
  }, []);

  // Animate the height between the preview and the full story.
  function animate(to: "open" | "closed") {
    const el = box.current;
    if (!el) return;
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const full = el.scrollHeight;
    if (reduce) {
      el.style.maxHeight = to === "open" ? "none" : `${PREVIEW_PX}px`;
      return;
    }
    el.style.maxHeight = `${to === "open" ? PREVIEW_PX : full}px`;
    void el.offsetHeight; // commit the start height
    el.style.maxHeight = `${to === "open" ? full : PREVIEW_PX}px`;
    if (to === "open") {
      el.addEventListener(
        "transitionend",
        () => {
          if (el.dataset.open === "true") el.style.maxHeight = "none"; // let it grow freely (embeds, images)
        },
        { once: true },
      );
    }
  }

  function toggle(e: React.MouseEvent) {
    e.preventDefault(); // the href is for crawlers and no-JS readers (CSS :target opens the story)
    const next = !open;
    setOpen(next);
    if (box.current) box.current.dataset.open = String(next);
    animate(next ? "open" : "closed");
    if (!next) {
      // Collapsing: bring the button back into view instead of leaving the reader far below.
      requestAnimationFrame(() => button.current?.scrollIntoView({ block: "center", behavior: "smooth" }));
    }
  }

  // Open instantly when navigating to something inside the hidden part.
  useEffect(() => {
    const el = box.current;
    if (!el) return;
    const openFor = (id: string) => {
      const target = id && document.getElementById(decodeURIComponent(id));
      if (!target || !el.contains(target) || el.dataset.open === "true") return false;
      el.dataset.open = "true";
      el.style.maxHeight = "none";
      setOpen(true);
      return true;
    };
    const onClick = (e: MouseEvent) => {
      const a = (e.target as Element | null)?.closest?.('a[href^="#"]');
      if (!a) return;
      if (openFor(a.getAttribute("href")!.slice(1))) {
        e.preventDefault();
        const id = decodeURIComponent(a.getAttribute("href")!.slice(1));
        requestAnimationFrame(() => document.getElementById(id)?.scrollIntoView({ behavior: "smooth" }));
        history.replaceState(null, "", `#${encodeURIComponent(id)}`);
      }
    };
    document.addEventListener("click", onClick);
    if (location.hash && openFor(location.hash.slice(1))) {
      requestAnimationFrame(() => document.getElementById(decodeURIComponent(location.hash.slice(1)))?.scrollIntoView());
    }
    return () => document.removeEventListener("click", onClick);
  }, []);

  const collapsed = needed && !open;

  return (
    <div className="relative">
      <div
        ref={box}
        id="article-content"
        data-open="false"
        className="overflow-hidden transition-[max-height] duration-500 ease-in-out motion-reduce:transition-none print:!max-h-none"
        // Constant while `needed`: React leaves it alone, animate() owns max-height after that.
        style={needed ? PREVIEW_STYLE : undefined}
      >
        {children}
      </div>

      {needed && (
        <div className={collapsed ? "relative -mt-28 pt-20" : "mt-6"}>
          {collapsed && (
            // Fade the last lines into the page background (page on phones, card on sm+).
            <div
              aria-hidden
              className="pointer-events-none absolute inset-x-0 top-0 h-28 bg-gradient-to-b from-transparent to-page sm:to-surface"
            />
          )}
          <div className="relative flex justify-center">
            <a
              ref={button}
              href="#article-content"
              role="button"
              onClick={toggle}
              aria-expanded={open}
              aria-controls="article-content"
              className="inline-flex min-h-11 items-center gap-2 rounded-md bg-brand px-7 font-bold text-white shadow-md transition hover:bg-brand-dark focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand"
            >
              {open ? "कम पढ़ें" : "और पढ़ें"}
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" aria-hidden className={open ? "rotate-180 transition" : "transition"}>
                <path d="m6 9 6 6 6-6" />
              </svg>
            </a>
          </div>
        </div>
      )}
    </div>
  );
}
