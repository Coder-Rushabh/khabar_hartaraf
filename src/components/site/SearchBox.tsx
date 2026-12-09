"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useId, useState, type KeyboardEvent } from "react";
import { SearchIcon } from "./icons";

type Suggestion = { title: string; href: string };

/** Search input with live headline suggestions (accessible combobox). */
export function SearchBox({ defaultValue = "", autoFocus }: { defaultValue?: string; autoFocus?: boolean }) {
  const [q, setQ] = useState(defaultValue);
  const [items, setItems] = useState<Suggestion[]>([]);
  const [open, setOpen] = useState(false);
  // Suggestion highlighted with the arrow keys (-1 = none; Enter then searches).
  const [active, setActive] = useState(-1);
  const listId = useId();
  const router = useRouter();

  useEffect(() => {
    const term = q.trim();
    if (term.length < 2) return;
    const ctrl = new AbortController();
    const t = setTimeout(() => {
      fetch(`/api/suggest?q=${encodeURIComponent(term)}`, { signal: ctrl.signal })
        .then((r) => (r.ok ? r.json() : []))
        .then((data: Suggestion[]) => {
          setItems(data);
          setActive(-1);
        })
        .catch(() => {});
    }, 200);
    return () => {
      clearTimeout(t);
      ctrl.abort();
    };
  }, [q]);

  const visible = open && q.trim().length >= 2 && items.length > 0;

  // Keyboard: ↓/↑ move through suggestions, Enter opens the highlighted one, Esc closes the list.
  const onKeyDown = (e: KeyboardEvent<HTMLInputElement>) => {
    if (e.key === "Escape") {
      setOpen(false);
      setActive(-1);
      return;
    }
    if (!visible) {
      if (e.key === "ArrowDown" && items.length > 0) setOpen(true);
      return;
    }
    if (e.key === "ArrowDown") {
      e.preventDefault();
      setActive((i) => (i + 1) % items.length);
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      setActive((i) => (i <= 0 ? items.length - 1 : i - 1));
    } else if (e.key === "Enter" && active >= 0) {
      e.preventDefault();
      setOpen(false);
      router.push(items[active].href);
    }
  };

  return (
    <div className="relative">
      <div className="flex overflow-hidden rounded-full border border-line bg-surface shadow-sm focus-within:border-brand">
        <input
          name="q"
          toolparamdescription="Words to search for, in Hindi or English."
          value={q}
          onChange={(e) => {
            setQ(e.target.value);
            setOpen(true);
            setActive(-1);
          }}
          onKeyDown={onKeyDown}
          onFocus={() => setOpen(true)}
          onBlur={() => setTimeout(() => setOpen(false), 150)}
          autoFocus={autoFocus}
          autoComplete="off"
          placeholder="जैसे: चुनाव, क्रिकेट, मौसम…"
          aria-label="खोज शब्द"
          role="combobox"
          aria-expanded={visible}
          aria-controls={listId}
          aria-autocomplete="list"
          aria-activedescendant={visible && active >= 0 ? `${listId}-${active}` : undefined}
          className="min-w-0 flex-1 bg-transparent px-5 py-3 text-base outline-none"
        />
        <button className="flex min-h-11 items-center gap-2 bg-brand px-5 font-bold text-white">
          <SearchIcon /> <span className="hidden sm:inline">खोजें</span>
        </button>
      </div>
      {visible && (
        <ul id={listId} role="listbox" className="absolute inset-x-0 top-full z-20 mt-1 overflow-hidden rounded-lg border border-line bg-surface shadow-lg">
          {items.map((s, i) => (
            <li key={s.href} id={`${listId}-${i}`} role="option" aria-selected={i === active}>
              <Link
                href={s.href}
                tabIndex={-1}
                onMouseDown={(e) => e.preventDefault() /* keep focus in the input so the list stays open until the click lands */}
                className={`block px-4 py-3 text-sm font-medium hover:bg-page ${i === active ? "bg-page" : ""}`}
              >
                {s.title}
              </Link>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
