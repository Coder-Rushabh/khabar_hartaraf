"use client";

import { usePathname, useSearchParams } from "next/navigation";
import { Suspense, useEffect, useRef } from "react";

/**
 * Top-of-page navigation bar (the "cheating" progress bar).
 *
 * The real progress of a navigation is unknowable, so the bar fakes it: it
 * jumps to 10%, then creeps toward 90% ever more slowly, and only finishes when
 * the new route has actually rendered. Waiting feels shorter when something
 * visibly moves. It appears only after 120ms, so instant (prefetched)
 * navigations never flash it. Pure transforms, no re-renders.
 */
export function NavProgress({ color = "var(--accent)" }: { color?: string }) {
  return (
    <Suspense fallback={null}>
      <Bar color={color} />
    </Suspense>
  );
}

function Bar({ color }: { color: string }) {
  const pathname = usePathname();
  const search = useSearchParams().toString();
  const el = useRef<HTMLDivElement>(null);
  const s = useRef({ active: false, value: 0, show: 0, tick: 0, safety: 0, hide: 0 });
  const finishRef = useRef<() => void>(() => {});

  useEffect(() => {
    const st = s.current;
    const set = (v: number, animate = true) => {
      st.value = v;
      const b = el.current;
      if (!b) return;
      b.style.transition = animate ? "transform 200ms ease-out, opacity 200ms ease" : "none";
      b.style.transform = `scaleX(${v})`;
    };

    const start = () => {
      if (st.active) return;
      st.active = true;
      clearTimeout(st.hide);
      set(0, false);
      st.show = window.setTimeout(() => {
        if (el.current) el.current.style.opacity = "1";
        set(0.1);
        // Asymptotic trickle: 10% → ~90%, slowing down the closer it gets.
        st.tick = window.setInterval(() => set(st.value + (0.9 - st.value) * 0.07), 180);
      }, 120);
      // Never spin forever if a click didn't end up navigating.
      st.safety = window.setTimeout(finish, 12_000);
    };

    function finish() {
      if (!st.active) return;
      st.active = false;
      clearTimeout(st.show);
      clearInterval(st.tick);
      clearTimeout(st.safety);
      if (!el.current || el.current.style.opacity !== "1") return set(0, false);
      set(1);
      st.hide = window.setTimeout(() => {
        if (el.current) el.current.style.opacity = "0";
        st.hide = window.setTimeout(() => set(0, false), 220);
      }, 200);
    }

    // Bubble phase on window runs after Next's <Link> handler, for every in-app link.
    const onClick = (e: MouseEvent) => {
      if (e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
      const a = (e.target as Element | null)?.closest?.("a[href]") as HTMLAnchorElement | null;
      if (!a || (a.target && a.target !== "_self") || a.hasAttribute("download")) return;
      const url = new URL(a.href, location.href);
      if (url.origin !== location.origin) return;
      if (url.pathname === location.pathname && url.search === location.search) return; // same page / #hash
      start();
    };
    const onSubmit = (e: SubmitEvent) => {
      const f = e.target as HTMLFormElement;
      if (!e.defaultPrevented && f.method === "get" && new URL(f.action, location.href).origin === location.origin) start();
    };

    window.addEventListener("click", onClick);
    window.addEventListener("submit", onSubmit);
    finishRef.current = finish;
    return () => {
      window.removeEventListener("click", onClick);
      window.removeEventListener("submit", onSubmit);
      finish();
    };
  }, []);

  // The new route has rendered: complete the bar.
  useEffect(() => {
    finishRef.current();
  }, [pathname, search]);

  return (
    <div aria-hidden className="pointer-events-none fixed inset-x-0 top-0 z-[60] h-[3px]">
      <div
        ref={el}
        className="h-full origin-left shadow-[0_0_8px_currentColor]"
        style={{ background: color, color, transform: "scaleX(0)", opacity: 0 }}
      />
    </div>
  );
}
