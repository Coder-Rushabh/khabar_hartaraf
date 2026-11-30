"use client";

import { useEffect, useRef } from "react";

/**
 * Thin reading-progress bar pinned directly under the sticky nav (#site-nav).
 *
 * 0% when the top of the article reaches the nav, 100% when its end is in
 * view. Pure transform updates, at most once per frame, passive listeners —
 * no re-renders while scrolling. Decorative, so hidden from screen readers.
 */
export function ReadingProgress({ target }: { target: string }) {
  const bar = useRef<HTMLDivElement>(null);
  const fill = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const article = document.querySelector<HTMLElement>(target);
    const nav = document.getElementById("site-nav");
    if (!article || !bar.current || !fill.current) return;

    let frame = 0;
    const update = () => {
      frame = 0;
      const navBottom = Math.max(0, nav?.getBoundingClientRect().bottom ?? 0);
      const r = article.getBoundingClientRect();
      const total = r.height - (window.innerHeight - navBottom);
      const p = total <= 0 ? 1 : Math.min(1, Math.max(0, (navBottom - r.top) / total));
      bar.current!.style.transform = `translateY(${navBottom}px)`;
      bar.current!.style.opacity = "1"; // hidden until positioned (no flash at top: 0)
      fill.current!.style.transform = `scaleX(${p})`;
    };
    const schedule = () => {
      if (!frame) frame = requestAnimationFrame(update);
    };

    update();
    window.addEventListener("scroll", schedule, { passive: true });
    window.addEventListener("resize", schedule, { passive: true });
    const ro = new ResizeObserver(schedule); // images/embeds loading change the length
    ro.observe(article);
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener("scroll", schedule);
      window.removeEventListener("resize", schedule);
      ro.disconnect();
    };
  }, [target]);

  return (
    <div ref={bar} aria-hidden className="pointer-events-none fixed inset-x-0 top-0 z-30 h-[3px] bg-black/10 opacity-0 dark:bg-white/10">
      <div ref={fill} className="h-full origin-left scale-x-0 bg-accent" />
    </div>
  );
}
