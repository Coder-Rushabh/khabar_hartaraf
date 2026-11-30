"use client";

import { usePathname } from "next/navigation";
import { useEffect } from "react";

const HERO = "article-hero";
const named = (sel: string) => document.querySelectorAll<HTMLElement>(sel);

/**
 * Shared-element transition for story cards: the image you tap grows into the
 * story's cover on the next page (when it renders in the same frame, i.e. it
 * was prefetched; otherwise the page simply cross-fades).
 *
 * Names are given at tap time, to exactly one element. A story can appear twice
 * on a page (lead + list), and two elements with the same
 * view-transition-name would cancel the whole transition.
 */
export function CoverMorph() {
  const pathname = usePathname();

  useEffect(() => {
    const onClick = (e: MouseEvent) => {
      if (e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
      const link = (e.target as Element | null)?.closest?.("a[href]");
      const cover = link?.querySelector<HTMLElement>("[data-vt-cover]");
      if (!cover) return;
      named("[data-vt-hero]").forEach((el) => (el.style.viewTransitionName = "none")); // current page's cover steps aside
      named("[data-vt-cover]").forEach((el) => (el.style.viewTransitionName = ""));
      cover.style.viewTransitionName = HERO;
    };
    document.addEventListener("click", onClick, true);
    return () => document.removeEventListener("click", onClick, true);
  }, []);

  // Navigation done (or abandoned): no card keeps the name.
  useEffect(() => {
    named("[data-vt-cover]").forEach((el) => (el.style.viewTransitionName = ""));
  }, [pathname]);

  return null;
}
