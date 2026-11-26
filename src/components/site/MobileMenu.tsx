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

/** Hamburger + slide-in drawer. Keyboard friendly: Esc closes, focus returns to the button. */
export function MobileMenu({ sections }: { sections: MenuSection[] }) {
  const [open, setOpen] = useState(false);
  const btn = useRef<HTMLButtonElement>(null);
  const panel = useRef<HTMLDivElement>(null);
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
    };
    document.addEventListener("keydown", onKey);
    document.body.style.overflow = "hidden";
    panel.current?.querySelector<HTMLElement>("a,button")?.focus();
    return () => {
      document.removeEventListener("keydown", onKey);
      document.body.style.overflow = "";
    };
  }, [open]);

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
          className={cn("absolute inset-0 bg-black/50 transition-opacity", open ? "opacity-100" : "opacity-0")}
          onClick={() => setOpen(false)}
        />
        <div
          ref={panel}
          id="mobile-menu"
          role="dialog"
          aria-modal="true"
          aria-label="मेन्यू"
          className={cn(
            "absolute inset-y-0 left-0 flex w-[85%] max-w-sm flex-col bg-surface shadow-xl transition-transform",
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
