"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { cn } from "@/lib/utils";

export type MenuSection = { name: string; href: string; children: { name: string; href: string }[] };

const EXTRA = [
  { name: "ताज़ा खबरें", href: "/latest" },
  { name: "ट्रेंडिंग", href: "/trending" },
  { name: "वीडियो", href: "/video" },
];
const INFO = [
  { name: "हमारे बारे में", href: "/about" },
  { name: "संपर्क करें", href: "/contact" },
  { name: "संपादकीय नीति", href: "/editorial-policy" },
  { name: "साइटमैप", href: "/sitemap" },
];

type CloseWatcherLike = { onclose: (() => void) | null; destroy: () => void };
declare global {
  interface Window {
    CloseWatcher?: new () => CloseWatcherLike;
  }
}

/**
 * Hamburger + slide-in drawer.
 *  - Esc, a tap outside, or Android's back gesture (CloseWatcher) closes it;
 *    focus returns to the button.
 *  - Swipe left to dismiss: the drawer follows the finger and can be dragged
 *    back mid-gesture. Releasing far or fast enough closes it, otherwise it
 *    springs back. CSS transitions start from wherever it is, so any animation
 *    can be interrupted.
 */
export function MobileMenu({ sections }: { sections: MenuSection[] }) {
  const [open, setOpen] = useState(false);
  const btn = useRef<HTMLButtonElement>(null);
  const panel = useRef<HTMLDivElement>(null);
  const backdrop = useRef<HTMLDivElement>(null);
  const drag = useRef<{ x: number; y: number; t: number; dx: number; active: boolean; id: number } | null>(null);
  const pathname = usePathname();

  // Close when the route changes.
  const [lastPath, setLastPath] = useState(pathname);
  if (lastPath !== pathname) {
    setLastPath(pathname);
    if (open) setOpen(false);
  }

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setOpen(false);
        btn.current?.focus();
      }
      // Keep Tab inside the open drawer (it is a modal dialog).
      if (e.key === "Tab" && panel.current) {
        const items = panel.current.querySelectorAll<HTMLElement>("a[href],button:not([disabled]),input,select,textarea,[tabindex]:not([tabindex='-1'])");
        const first = items[0];
        const last = items[items.length - 1];
        if (!first) return;
        if (e.shiftKey && (document.activeElement === first || !panel.current.contains(document.activeElement))) {
          e.preventDefault();
          last.focus();
        } else if (!e.shiftKey && (document.activeElement === last || !panel.current.contains(document.activeElement))) {
          e.preventDefault();
          first.focus();
        }
      }
    };
    document.addEventListener("keydown", onKey);
    document.body.style.overflow = "hidden";
    panel.current?.querySelector<HTMLElement>("a,button")?.focus();
    // Android back button / predictive-back gesture closes the drawer instead of leaving the page.
    let watcher: CloseWatcherLike | null = null;
    try {
      if (window.CloseWatcher) {
        watcher = new window.CloseWatcher();
        watcher.onclose = () => {
          setOpen(false);
          btn.current?.focus();
        };
      }
    } catch {
      watcher = null;
    }
    return () => {
      document.removeEventListener("keydown", onKey);
      document.body.style.overflow = "";
      watcher?.destroy();
    };
  }, [open]);

  // ---- swipe to dismiss
  function onPointerDown(e: React.PointerEvent) {
    if (e.pointerType === "mouse") return;
    drag.current = { x: e.clientX, y: e.clientY, t: performance.now(), dx: 0, active: false, id: e.pointerId };
  }
  function onPointerMove(e: React.PointerEvent) {
    const d = drag.current;
    const p = panel.current;
    if (!d || !p || e.pointerId !== d.id) return;
    const dx = e.clientX - d.x;
    const dy = e.clientY - d.y;
    if (!d.active) {
      // Only a mostly-horizontal leftward move becomes a drag; vertical stays a scroll.
      if (Math.abs(dx) < 8 || Math.abs(dx) < Math.abs(dy) * 1.2) return;
      d.active = true;
      p.setPointerCapture(e.pointerId);
      p.style.transition = "none";
      if (backdrop.current) backdrop.current.style.transition = "none";
    }
    d.dx = Math.min(0, dx);
    const w = p.offsetWidth;
    // A little resistance if pulled the wrong way (right).
    p.style.transform = `translateX(${dx > 0 ? Math.sqrt(dx) * 2 : d.dx}px)`;
    if (backdrop.current) backdrop.current.style.opacity = String(Math.max(0, 1 + d.dx / w));
  }
  function onPointerEnd() {
    const d = drag.current;
    const p = panel.current;
    drag.current = null;
    if (!d?.active || !p) return;
    const velocity = d.dx / Math.max(1, performance.now() - d.t); // px/ms, negative = left
    // Hand back to the CSS transition from the current spot (interruptible).
    p.style.transition = "";
    p.style.transform = "";
    if (backdrop.current) {
      backdrop.current.style.transition = "";
      backdrop.current.style.opacity = "";
    }
    if (d.dx < -p.offsetWidth * 0.33 || velocity < -0.45) setOpen(false);
  }

  const item = "flex min-h-11 items-center rounded-md px-3 font-semibold hover:bg-page";

  return (
    <>
      <button
        ref={btn}
        type="button"
        onClick={() => setOpen(true)}
        aria-label="मेन्यू खोलें"
        aria-expanded={open}
        aria-controls="mobile-menu"
        className="grid size-11 place-items-center rounded-md hover:bg-page lg:hidden"
      >
        <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" aria-hidden>
          <path d="M4 7h16M4 12h16M4 17h16" />
        </svg>
      </button>

      <div className={cn("fixed inset-0 z-50 lg:hidden", open ? "visible" : "invisible")} aria-hidden={!open}>
        <div
          ref={backdrop}
          className={cn("absolute inset-0 bg-black/50 transition-opacity duration-300", open ? "opacity-100" : "opacity-0")}
          onClick={() => setOpen(false)}
        />
        <div
          ref={panel}
          id="mobile-menu"
          role="dialog"
          aria-modal="true"
          aria-label="मेन्यू"
          onPointerDown={onPointerDown}
          onPointerMove={onPointerMove}
          onPointerUp={onPointerEnd}
          onPointerCancel={onPointerEnd}
          className={cn(
            "absolute inset-y-0 left-0 flex w-[85%] max-w-sm touch-pan-y flex-col bg-surface pl-[env(safe-area-inset-left)] pt-[env(safe-area-inset-top)] pb-[env(safe-area-inset-bottom)] shadow-xl transition-transform duration-300 ease-[cubic-bezier(0.2,0,0,1)]",
            open ? "translate-x-0" : "-translate-x-full",
          )}
        >
          <div className="flex items-center justify-between border-b border-line px-4 py-3">
            <span className="text-lg font-extrabold">मेन्यू</span>
            <button
              type="button"
              onClick={() => {
                setOpen(false);
                btn.current?.focus();
              }}
              aria-label="मेन्यू बंद करें"
              className="grid size-11 place-items-center rounded-md text-2xl hover:bg-page"
            >
              ×
            </button>
          </div>
          <nav className="flex-1 overflow-y-auto p-3" aria-label="सभी सेक्शन">
            <ul className="space-y-0.5">
              <li><Link href="/" className={item}>होम</Link></li>
              {EXTRA.map((l) => (
                <li key={l.href}><Link href={l.href} className={item}>{l.name}</Link></li>
              ))}
            </ul>
            <p className="mt-4 px-3 text-xs font-bold uppercase tracking-wide text-muted">सेक्शन</p>
            <ul className="mt-1 space-y-0.5">
              {sections.map((s) => (
                <li key={s.href}>
                  <Link href={s.href} className={item}>{s.name}</Link>
                  {s.children.length > 0 && (
                    <ul className="ml-4 border-l border-line pl-2">
                      {s.children.map((c) => (
                        <li key={c.href}>
                          <Link href={c.href} className={cn(item, "font-medium text-muted")}>{c.name}</Link>
                        </li>
                      ))}
                    </ul>
                  )}
                </li>
              ))}
            </ul>
            <p className="mt-4 px-3 text-xs font-bold uppercase tracking-wide text-muted">जानकारी</p>
            <ul className="mt-1 space-y-0.5">
              {INFO.map((l) => (
                <li key={l.href}><Link href={l.href} className={cn(item, "font-medium")}>{l.name}</Link></li>
              ))}
            </ul>
          </nav>
        </div>
      </div>
    </>
  );
}
