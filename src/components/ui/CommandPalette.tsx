"use client";

import { useRouter } from "next/navigation";
import { useEffect, useId, useMemo, useRef, useState, useSyncExternalStore } from "react";

export type Command = {
  id: string;
  label: string;
  group: string;
  href?: string;
  perform?: () => void;
  /** Shortcut shown on the right, e.g. "G H" or "N". */
  hint?: string;
  keywords?: string;
};

type Labels = { placeholder: string; empty: string; searching: string; results: string; open: string };

const OPEN_EVENT = "command-palette:open";
/** Open the palette from any button. */
export const openCommandPalette = () => window.dispatchEvent(new Event(OPEN_EVENT));

const isMac = () => /Mac|iPhone|iPad/.test(navigator.platform || navigator.userAgent);
const noop = () => () => {};
/** "⌘" on Apple devices, "Ctrl" elsewhere (empty during SSR to avoid a mismatch). */
export function useModKey() {
  return useSyncExternalStore(noop, () => (isMac() ? "⌘" : "Ctrl"), () => "");
}

/** A keyboard-shortcut hint. Hidden on touch-only screens, where there's no keyboard. */
export function ShortcutHint({ keys, className = "" }: { keys: string[]; className?: string }) {
  const mod = useModKey();
  if (!mod) return null;
  return (
    <span aria-hidden className={`hidden items-center gap-0.5 [@media(hover:hover)]:inline-flex ${className}`}>
      {keys.map((k) => (
        <kbd key={k}>{k === "mod" ? mod : k}</kbd>
      ))}
    </span>
  );
}

const isTyping = (el: EventTarget | null) =>
  el instanceof HTMLElement && (el.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(el.tagName));

/**
 * ⌘K / Ctrl+K command menu (also "/" when not typing). Static commands filter
 * instantly; `search` adds live results with a stale-while-revalidate cache.
 */
export function CommandPalette({
  commands,
  search,
  fallbackHref,
  labels,
}: {
  commands: Command[];
  search?: (q: string, signal: AbortSignal) => Promise<Command[]>;
  /** Where Enter goes when nothing matches, e.g. the full search page. */
  fallbackHref?: (q: string) => string;
  labels: Labels;
}) {
  const router = useRouter();
  const dialog = useRef<HTMLDialogElement>(null);
  const input = useRef<HTMLInputElement>(null);
  const [q, setQ] = useState("");
  const [remote, setRemote] = useState<Command[]>([]);
  const [loading, setLoading] = useState(false);
  const [active, setActive] = useState(0);
  const cache = useRef(new Map<string, Command[]>());
  const listId = useId();

  const close = () => dialog.current?.close();

  // Global shortcuts
  useEffect(() => {
    const open = () => {
      const d = dialog.current;
      if (!d || d.open) return;
      d.showModal();
      input.current?.select();
    };
    const onKey = (e: KeyboardEvent) => {
      if ((e.key === "k" || e.key === "K") && (e.metaKey || e.ctrlKey)) {
        e.preventDefault();
        if (dialog.current?.open) dialog.current.close();
        else open();
      } else if (e.key === "/" && !isTyping(e.target) && !e.metaKey && !e.ctrlKey) {
        e.preventDefault();
        open();
      }
    };
    window.addEventListener("keydown", onKey);
    window.addEventListener(OPEN_EVENT, open);
    return () => {
      window.removeEventListener("keydown", onKey);
      window.removeEventListener(OPEN_EVENT, open);
    };
  }, []);

  // Live results: show the cached answer at once, then refresh it (stale-while-revalidate).
  const term = q.trim();
  useEffect(() => {
    if (!search || term.length < 2) return;
    const ctrl = new AbortController();
    const cached = cache.current.get(term);
    const t = setTimeout(
      () => {
        if (cached) setRemote(cached); // stale answer first…
        setLoading(true); // …then revalidate
        search(term, ctrl.signal)
          .then((r) => {
            cache.current.set(term, r);
            setRemote(r);
          })
          .catch(() => {})
          .finally(() => !ctrl.signal.aborted && setLoading(false));
      },
      cached ? 0 : 160,
    );
    return () => {
      clearTimeout(t);
      ctrl.abort();
    };
  }, [term, search]);

  const results = useMemo(() => {
    const needle = term.toLowerCase();
    const local = needle
      ? commands.filter((c) => `${c.label} ${c.keywords ?? ""} ${c.group}`.toLowerCase().includes(needle))
      : commands;
    // While a new query loads, the previous results stay (stale-while-revalidate).
    const live = term.length >= 2 ? remote : [];
    return [...live, ...local];
  }, [commands, term, remote]);

  const current = Math.min(active, Math.max(0, results.length - 1));

  function run(c: Command | undefined) {
    if (!c) return;
    close();
    if (c.perform) c.perform();
    else if (c.href) router.push(c.href);
  }

  function onKeyDown(e: React.KeyboardEvent) {
    if (e.key === "ArrowDown" || (e.key === "n" && e.ctrlKey)) {
      e.preventDefault();
      setActive((current + 1) % Math.max(1, results.length));
    } else if (e.key === "ArrowUp" || (e.key === "p" && e.ctrlKey)) {
      e.preventDefault();
      setActive((current - 1 + results.length) % Math.max(1, results.length));
    } else if (e.key === "Enter") {
      e.preventDefault();
      if (results[current]) run(results[current]);
      else if (term && fallbackHref) run({ id: "fallback", label: term, group: "", href: fallbackHref(term) });
    }
  }

  // Keep the highlighted row in view.
  useEffect(() => {
    document.getElementById(`${listId}-${current}`)?.scrollIntoView({ block: "nearest" });
  }, [current, listId]);

  let lastGroup = "";
  return (
    <dialog
      ref={dialog}
      aria-label={labels.open}
      onClick={(e) => e.target === dialog.current && close()} // click on the backdrop
      onClose={() => {
        setQ("");
        setActive(0);
      }}
      className="m-0 mx-auto mt-[12vh] w-[min(640px,calc(100vw-1.5rem))] max-w-none overflow-hidden rounded-2xl border border-line bg-surface p-0 text-ink shadow-2xl backdrop:bg-black/50 backdrop:backdrop-blur-[2px]"
    >
      <div className="flex items-center gap-3 border-b border-line px-4">
        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" className="shrink-0 text-muted" aria-hidden>
          <circle cx="11" cy="11" r="7" />
          <path d="m20 20-3.5-3.5" />
        </svg>
        <input
          ref={input}
          value={q}
          onChange={(e) => {
            setQ(e.target.value);
            setActive(0);
          }}
          onKeyDown={onKeyDown}
          placeholder={labels.placeholder}
          aria-label={labels.placeholder}
          role="combobox"
          aria-expanded
          aria-controls={listId}
          aria-activedescendant={results.length ? `${listId}-${current}` : undefined}
          autoComplete="off"
          enterKeyHint="go"
          className="min-h-14 min-w-0 flex-1 bg-transparent text-base outline-none"
        />
        {loading ? (
          <span className="text-xs text-muted">{labels.searching}</span>
        ) : (
          <kbd className="hidden [@media(hover:hover)]:inline">Esc</kbd>
        )}
      </div>
      <ul id={listId} role="listbox" className="max-h-[min(60vh,440px)] overflow-y-auto overscroll-contain p-2">
        {results.length === 0 && <li className="px-3 py-8 text-center text-sm text-muted">{term ? labels.empty : ""}</li>}
        {results.map((c, i) => {
          const header = c.group !== lastGroup ? c.group : "";
          lastGroup = c.group;
          return (
            <li key={`${c.group}-${c.id}`} role="presentation">
              {header && <p className="px-3 pb-1 pt-3 text-[11px] font-bold uppercase tracking-wider text-muted first:pt-1">{header}</p>}
              <div
                id={`${listId}-${i}`}
                role="option"
                aria-selected={i === current}
                onPointerMove={() => i !== current && setActive(i)}
                onClick={() => run(c)}
                className={`flex min-h-11 cursor-pointer items-center justify-between gap-3 rounded-lg px-3 py-2 text-[15px] ${i === current ? "bg-brand text-white" : ""}`}
              >
                <span className="line-clamp-2 min-w-0">{c.label}</span>
                {c.hint && (
                  <span className="flex shrink-0 gap-0.5">
                    {c.hint.split(" ").map((k) => (
                      <kbd key={k} className={i === current ? "border-white/40 bg-transparent text-white" : ""}>{k}</kbd>
                    ))}
                  </span>
                )}
              </div>
            </li>
          );
        })}
      </ul>
      <div className="hidden items-center gap-4 border-t border-line px-4 py-2 text-xs text-muted [@media(hover:hover)]:flex">
        <span className="flex items-center gap-1"><kbd>↑</kbd><kbd>↓</kbd></span>
        <span className="flex items-center gap-1"><kbd>↵</kbd> {labels.open}</span>
      </div>
    </dialog>
  );
}
