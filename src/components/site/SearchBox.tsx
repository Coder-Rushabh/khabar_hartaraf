"use client";

import Link from "next/link";
import { useEffect, useId, useState } from "react";
import { SearchIcon } from "./icons";

type Suggestion = { title: string; href: string };

/** Search input with live headline suggestions (accessible combobox). */
export function SearchBox({ defaultValue = "", autoFocus }: { defaultValue?: string; autoFocus?: boolean }) {
  const [q, setQ] = useState(defaultValue);
  const [items, setItems] = useState<Suggestion[]>([]);
  const [open, setOpen] = useState(false);
  const listId = useId();

  useEffect(() => {
    const term = q.trim();
    if (term.length < 2) return;
    const ctrl = new AbortController();
    const t = setTimeout(() => {
      fetch(`/api/suggest?q=${encodeURIComponent(term)}`, { signal: ctrl.signal })
        .then((r) => (r.ok ? r.json() : []))
        .then((data: Suggestion[]) => setItems(data))
        .catch(() => {});
    }, 200);
    return () => {
      clearTimeout(t);
      ctrl.abort();
    };
  }, [q]);

  const visible = open && q.trim().length >= 2 && items.length > 0;

  return (
    <div className="relative">
      <div className="flex overflow-hidden rounded-full border border-line bg-surface shadow-sm focus-within:border-brand">
        <input
          name="q"
          value={q}
          onChange={(e) => {
            setQ(e.target.value);
            setOpen(true);
          }}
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
          className="min-w-0 flex-1 bg-transparent px-5 py-3 text-base outline-none"
        />
        <button className="flex min-h-11 items-center gap-2 bg-brand px-5 font-bold text-white">
          <SearchIcon /> <span className="hidden sm:inline">खोजें</span>
        </button>
      </div>
      {visible && (
        <ul id={listId} role="listbox" className="absolute inset-x-0 top-full z-20 mt-1 overflow-hidden rounded-lg border border-line bg-surface shadow-lg">
          {items.map((s) => (
            <li key={s.href} role="option" aria-selected={false}>
              <Link href={s.href} className="block px-4 py-3 text-sm font-medium hover:bg-page">
                {s.title}
              </Link>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
