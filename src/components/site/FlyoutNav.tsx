"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { cn } from "@/lib/utils";

export type FlyoutItem = { key: string; name: string; href: string; children: { name: string; href: string }[] };

type Pt = { x: number; y: number };
type TPt = Pt & { t: number };

/** Is p inside triangle abc? (sign test) */
function inTriangle(p: Pt, a: Pt, b: Pt, c: Pt) {
  const s = (p1: Pt, p2: Pt, p3: Pt) => (p1.x - p3.x) * (p2.y - p3.y) - (p2.x - p3.x) * (p1.y - p3.y);
  const d1 = s(p, a, b);
  const d2 = s(p, b, c);
  const d3 = s(p, c, a);
  return !((d1 < 0 || d2 < 0 || d3 < 0) && (d1 > 0 || d2 > 0 || d3 > 0));
}

/** Heading into the open panel? Triangle: where the pointer was ~150ms ago → panel's top-left → top-right. */
function aimingAt(panel: HTMLElement | null, t: TPt[]) {
  const box = panel?.getBoundingClientRect();
  if (!box || t.length < 2) return false;
  if (performance.now() - t[t.length - 1].t > 150) return false; // pointer has stopped
  const from = t[0];
  const now = t[t.length - 1];
  const slop = 8;
  return now.y > from.y - 1 && inTriangle(now, { x: from.x, y: from.y - slop }, { x: box.left - slop, y: box.top }, { x: box.right + slop, y: box.top });
}

/**
 * Category tabs with sub-section flyouts (desktop, mouse only).
 *
 * "Safe triangle": while a flyout is open, moving the pointer diagonally from
 * its tab toward the panel crosses neighbouring tabs. Those tabs don't take
 * over while the pointer is still heading into the open panel (inside the
 * triangle from where it was to the panel's top corners); they switch only once
 * it stops aiming there. Touch screens just follow the link.
 *
 * Keyboard: Tab moves along the tabs (each opens its category page); ArrowDown
 * on a tab opens its panel and focuses the first link; Escape closes it and
 * returns focus to the tab.
 */
export function FlyoutNav({ items }: { items: FlyoutItem[] }) {
  const [open, setOpen] = useState<string | null>(null);
  const [pos, setPos] = useState<{ left: number; top: number }>({ left: 0, top: 0 });
  const panel = useRef<HTMLDivElement>(null);
  const triggers = useRef(new Map<string, HTMLLIElement>());
  const trail = useRef<TPt[]>([]);
  const switchTimer = useRef(0);
  const closeTimer = useRef(0);
  const openRef = useRef<string | null>(null);
  useEffect(() => {
    openRef.current = open;
  }, [open]);

  // Track the pointer only while a flyout is open.
  useEffect(() => {
    if (!open) return;
    const onMove = (e: PointerEvent) => {
      const t = performance.now();
      trail.current.push({ x: e.clientX, y: e.clientY, t });
      while (trail.current.length > 2 && t - trail.current[0].t > 150) trail.current.shift();
    };
    const close = () => setOpen(null);
    document.addEventListener("pointermove", onMove, { passive: true });
    window.addEventListener("scroll", close, { passive: true });
    window.addEventListener("resize", close);
    return () => {
      document.removeEventListener("pointermove", onMove);
      window.removeEventListener("scroll", close);
      window.removeEventListener("resize", close);
    };
  }, [open]);

  function show(key: string) {
    const li = triggers.current.get(key);
    if (!li) return;
    const r = li.getBoundingClientRect();
    const nav = li.closest("nav")!.getBoundingClientRect();
    setPos({ left: Math.max(8, Math.min(r.left, window.innerWidth - 520)), top: nav.bottom });
    setOpen(key);
  }

  function enter(key: string, e: React.PointerEvent) {
    if (e.pointerType !== "mouse") return;
    clearTimeout(closeTimer.current);
    clearTimeout(switchTimer.current);
    if (openRef.current === key) return;
    if (openRef.current && aimingAt(panel.current, trail.current)) {
      // Passing over on the way to the open panel: decide again when the pointer settles.
      const retry = () => {
        if (aimingAt(panel.current, trail.current)) switchTimer.current = window.setTimeout(retry, 120);
        else show(key);
      };
      switchTimer.current = window.setTimeout(retry, 120);
      return;
    }
    // Small intent delay so sweeping across the bar doesn't flash menus.
    switchTimer.current = window.setTimeout(() => show(key), openRef.current ? 0 : 90);
  }

  function leave() {
    clearTimeout(switchTimer.current);
    closeTimer.current = window.setTimeout(() => setOpen(null), 220);
  }

  const current = items.find((i) => i.key === open);

  /** Close the panel and put keyboard focus back on its tab (Escape inside the panel). */
  function closeToTrigger() {
    const key = openRef.current;
    setOpen(null);
    if (key) triggers.current.get(key)?.querySelector("a")?.focus();
  }

  return (
    <>
      {items.map((item) => (
        <li
          key={item.key}
          ref={(el) => {
            if (el) triggers.current.set(item.key, el);
            else triggers.current.delete(item.key);
          }}
          className="shrink-0"
          onPointerEnter={(e) => item.children.length > 0 && enter(item.key, e)}
          onPointerLeave={(e) => e.pointerType === "mouse" && leave()}
          // Tabbing to another tab closes a panel opened from the keyboard.
          onFocus={() => openRef.current && openRef.current !== item.key && setOpen(null)}
          onKeyDown={(e) => {
            if (e.key === "Escape") setOpen(null);
            if (e.key === "ArrowDown" && item.children.length) {
              e.preventDefault();
              show(item.key);
              requestAnimationFrame(() => panel.current?.querySelector("a")?.focus());
            }
          }}
        >
          <Link
            href={item.href}
            aria-haspopup={item.children.length ? "true" : undefined}
            aria-expanded={item.children.length ? open === item.key : undefined}
            className={cn("flex h-11 items-center gap-1 whitespace-nowrap px-3 hover:bg-black/15", open === item.key && "bg-black/15")}
          >
            {item.name}
            {item.children.length > 0 && (
              <svg width="10" height="10" viewBox="0 0 10 10" aria-hidden className="hidden opacity-70 lg:block">
                <path d="M2 3.5 5 6.5 8 3.5" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
              </svg>
            )}
          </Link>
        </li>
      ))}
      {current && (
        <li className="contents">
          {/* position: fixed escapes the scrolling tab bar's overflow clipping */}
          <div
            ref={panel}
            onPointerEnter={() => clearTimeout(closeTimer.current)}
            onPointerLeave={leave}
            onBlur={(e) => !e.currentTarget.contains(e.relatedTarget as Node) && setOpen(null)}
            onKeyDown={(e) => {
              if (e.key === "Escape") {
                e.preventDefault();
                closeToTrigger();
              }
            }}
            style={{ left: pos.left, top: pos.top }}
            className="fixed z-40 hidden w-max max-w-[min(520px,calc(100vw-16px))] animate-[toast-in_160ms_ease-out] rounded-b-lg border border-t-0 border-line bg-surface p-2 text-ink shadow-xl lg:block"
          >
            <p className="px-3 pb-1 pt-1 text-[11px] font-bold uppercase tracking-wider text-muted">{current.name}</p>
            <ul className="grid grid-cols-2 gap-x-2">
              {current.children.map((c) => (
                <li key={c.href}>
                  <Link
                    href={c.href}
                    onClick={() => setOpen(null)}
                    className="block min-h-10 whitespace-nowrap rounded-md px-3 py-2 text-[15px] font-semibold hover:bg-page hover:text-brand"
                  >
                    {c.name}
                  </Link>
                </li>
              ))}
              <li className="col-span-2 border-t border-line pt-1">
                <Link href={current.href} onClick={() => setOpen(null)} className="block rounded-md px-3 py-2 text-sm font-bold text-brand hover:bg-page">
                  सभी {current.name} खबरें →
                </Link>
              </li>
            </ul>
          </div>
        </li>
      )}
    </>
  );
}
