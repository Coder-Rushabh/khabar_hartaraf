"use client";

import { useEffect, useRef, useSyncExternalStore } from "react";

export type Toast = {
  id: number;
  message: string;
  action?: { label: string; onClick: () => void };
  /** ms before it hides itself; the timer pauses while hovered or touched. */
  duration?: number;
  onDismiss?: () => void;
};

// Tiny global store: call toast() from anywhere on the client.
let toasts: Toast[] = [];
let nextId = 1;
const listeners = new Set<() => void>();
const emit = () => listeners.forEach((l) => l());

export function toast(t: Omit<Toast, "id">) {
  const id = nextId++;
  toasts = [...toasts.slice(-2), { id, duration: 5000, ...t }]; // at most 3 on screen
  emit();
  return id;
}

/** Remove a toast. `runOnDismiss: false` when its action button already handled the outcome. */
export function dismissToast(id: number, runOnDismiss = true) {
  const t = toasts.find((x) => x.id === id);
  if (!t) return;
  toasts = toasts.filter((x) => x.id !== id);
  emit();
  if (runOnDismiss) t.onDismiss?.();
}

const subscribe = (l: () => void) => {
  listeners.add(l);
  return () => listeners.delete(l);
};

/** Mount once per layout. Sits above the phone bottom bar and the safe area. */
export function Toaster() {
  const list = useSyncExternalStore(subscribe, () => toasts, () => toasts);
  return (
    <div
      aria-live="polite"
      className="pointer-events-none fixed inset-x-0 z-[70] flex flex-col items-center gap-2 px-3 bottom-[calc(env(safe-area-inset-bottom)+4.5rem)] md:bottom-6"
    >
      {list.map((t) => (
        <ToastItem key={t.id} t={t} />
      ))}
    </div>
  );
}

function ToastItem({ t }: { t: Toast }) {
  const ref = useRef<HTMLDivElement>(null);
  const timer = useRef(0);
  const left = useRef(t.duration ?? 5000);
  const startedAt = useRef(0);

  useEffect(() => {
    const run = () => {
      startedAt.current = Date.now();
      timer.current = window.setTimeout(() => dismissToast(t.id), left.current);
    };
    const pause = () => {
      clearTimeout(timer.current);
      left.current = Math.max(1200, left.current - (Date.now() - startedAt.current));
    };
    const node = ref.current!;
    run();
    node.addEventListener("pointerenter", pause);
    node.addEventListener("pointerleave", run);
    return () => {
      clearTimeout(timer.current);
      node.removeEventListener("pointerenter", pause);
      node.removeEventListener("pointerleave", run);
    };
  }, [t.id]);

  // Swipe sideways to dismiss: follows the finger, springs back if not far enough.
  const drag = useRef<{ x: number; dx: number; t: number } | null>(null);
  const onPointerDown = (e: React.PointerEvent) => {
    if ((e.target as Element).closest("button")) return;
    drag.current = { x: e.clientX, dx: 0, t: performance.now() };
    ref.current!.setPointerCapture(e.pointerId);
    ref.current!.style.transition = "none";
  };
  const onPointerMove = (e: React.PointerEvent) => {
    if (!drag.current) return;
    drag.current.dx = e.clientX - drag.current.x;
    const n = ref.current!;
    n.style.transform = `translateX(${drag.current.dx}px)`;
    n.style.opacity = String(1 - Math.min(1, Math.abs(drag.current.dx) / 240));
  };
  const onPointerUp = () => {
    const d = drag.current;
    drag.current = null;
    if (!d) return;
    const n = ref.current!;
    const velocity = Math.abs(d.dx) / Math.max(1, performance.now() - d.t);
    n.style.transition = "transform 200ms cubic-bezier(0.2,0,0,1), opacity 200ms";
    if (Math.abs(d.dx) > 100 || velocity > 0.6) {
      n.style.transform = `translateX(${Math.sign(d.dx) * 400}px)`;
      n.style.opacity = "0";
      setTimeout(() => dismissToast(t.id), 180);
    } else {
      n.style.transform = "";
      n.style.opacity = "";
    }
  };

  return (
    <div
      ref={ref}
      role="status"
      onPointerDown={onPointerDown}
      onPointerMove={onPointerMove}
      onPointerUp={onPointerUp}
      onPointerCancel={onPointerUp}
      className="pointer-events-auto flex min-h-12 w-full max-w-md touch-pan-y select-none items-center gap-3 rounded-xl bg-[#18181b] py-2 pl-4 pr-2 text-sm font-medium text-white shadow-2xl ring-1 ring-white/10 animate-[toast-in_220ms_cubic-bezier(0.2,0,0,1)]"
    >
      <span className="min-w-0 flex-1">{t.message}</span>
      {t.action && (
        <button
          type="button"
          onClick={() => {
            t.action!.onClick();
            dismissToast(t.id, false); // the action replaces the default outcome
          }}
          className="min-h-9 rounded-lg px-3 font-bold text-accent hover:bg-white/10"
        >
          {t.action.label}
        </button>
      )}
      <button
        type="button"
        onClick={() => dismissToast(t.id)}
        aria-label="Close"
        className="hit-slop grid size-8 place-items-center rounded-lg text-white/60 hover:bg-white/10 hover:text-white"
      >
        ×
      </button>
    </div>
  );
}
