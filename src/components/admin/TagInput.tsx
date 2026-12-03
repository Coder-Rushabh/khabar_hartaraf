"use client";

import { useId, useMemo, useRef, useState } from "react";
import { slugify } from "@/lib/utils";
import { inputCls } from "./forms";

export type TagOption = { slug: string; name: string };

const MAX_TAGS = 15;

/** Same name whatever the capitalisation / spacing. */
const norm = (s: string) => s.trim().replace(/\s+/g, " ").toLowerCase();
/**
 * Loose spelling key for "did you mean" hints: slug without vowels or doubled
 * letters, so "narendr-modi" ≈ "narendra-modi", "maharashtra" ≈ "maharastra".
 * Only used to suggest an existing tag; never merges anything by itself.
 */
const looseKey = (slug: string) => slug.replace(/[aeiouyh]/g, "").replace(/(.)\1+/g, "$1");

/**
 * Website tags (internal topics) for a story — not social-media hashtags.
 *
 * Type a name (Hindi or English) and pick an existing tag from the suggestions,
 * or press Enter to create a new one. Existing tags are re-used when the name
 * or URL matches, and look-alike spellings are suggested, so the same topic
 * doesn't end up as two tags. Submits a JSON list of { slug, name } as "tags".
 */
export function TagInput({ allTags, defaultValue }: { allTags: TagOption[]; defaultValue: TagOption[] }) {
  const [selected, setSelected] = useState<TagOption[]>(defaultValue);
  const [text, setText] = useState("");
  const [active, setActive] = useState(0);
  const [open, setOpen] = useState(false);
  const [notice, setNotice] = useState("");
  const input = useRef<HTMLInputElement>(null);
  const listId = useId();

  const bySlug = useMemo(() => new Map(allTags.map((t) => [t.slug, t])), [allTags]);
  const byName = useMemo(() => new Map(allTags.map((t) => [norm(t.name), t])), [allTags]);

  const query = text.replace(/^#+/, "").trim();
  const querySlug = slugify(query, 60);
  const taken = new Set(selected.map((t) => t.slug));

  /** The existing tag this text means exactly (same name or same URL), if any. */
  const exact = query ? (byName.get(norm(query)) ?? (querySlug ? bySlug.get(querySlug) : undefined)) : undefined;

  const suggestions = useMemo(() => {
    if (!query) return [];
    const q = norm(query);
    const key = querySlug ? looseKey(querySlug) : "";
    const scored: { t: TagOption; score: number }[] = [];
    for (const t of allTags) {
      if (taken.has(t.slug)) continue;
      const name = norm(t.name);
      let score = 0;
      if (name === q || t.slug === querySlug) score = 100;
      else if (name.startsWith(q) || (querySlug && t.slug.startsWith(querySlug))) score = 60;
      else if (name.includes(q) || (querySlug && t.slug.includes(querySlug))) score = 40;
      else if (key.length >= 3 && looseKey(t.slug) === key) score = 30; // look-alike spelling
      if (score) scored.push({ t, score });
    }
    return scored
      .sort((a, b) => b.score - a.score || a.t.name.localeCompare(b.t.name))
      .slice(0, 8)
      .map((s) => s.t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [query, querySlug, allTags, selected]);

  // Last row: create a new tag, unless the text already is an existing tag.
  const canCreate = Boolean(query && querySlug && !exact && !taken.has(querySlug));
  const rows = canCreate ? suggestions.length + 1 : suggestions.length;

  function add(tag: TagOption) {
    setNotice("");
    if (taken.has(tag.slug)) return setNotice(`“${tag.name}” is already added.`);
    if (selected.length >= MAX_TAGS) return setNotice(`Up to ${MAX_TAGS} tags per story.`);
    setSelected([...selected, tag]);
    setText("");
    setActive(0);
    input.current?.focus();
  }

  function addFromText() {
    if (!query) return;
    if (exact) return add(exact);
    if (!querySlug) return setNotice("Use letters or numbers in the tag name.");
    const name = query.replace(/\s+/g, " ").slice(0, 80);
    add({ slug: querySlug, name });
  }

  function choose(i: number) {
    if (i < suggestions.length) add(suggestions[i]);
    else addFromText();
  }

  function onKeyDown(e: React.KeyboardEvent<HTMLInputElement>) {
    if (e.key === "Enter" || e.key === "," || e.key === "Tab") {
      if (!query) return; // Tab / Enter with nothing typed: normal behaviour
      e.preventDefault();
      if (open && rows > 0) choose(Math.min(active, rows - 1));
      else addFromText();
    } else if (e.key === "ArrowDown" && rows) {
      e.preventDefault();
      setOpen(true);
      setActive((a) => (a + 1) % rows);
    } else if (e.key === "ArrowUp" && rows) {
      e.preventDefault();
      setActive((a) => (a - 1 + rows) % rows);
    } else if (e.key === "Escape") {
      setOpen(false);
    } else if (e.key === "Backspace" && !text && selected.length) {
      setSelected(selected.slice(0, -1));
    }
  }

  const showList = open && query.length > 0 && rows > 0;
  const lookAlike = !exact && suggestions.find((t) => querySlug && looseKey(t.slug) === looseKey(querySlug));

  return (
    <div>
      <input type="hidden" name="tags" value={JSON.stringify(selected)} />
      <div
        className={`${inputCls} flex min-h-11 cursor-text flex-wrap items-center gap-1.5 py-1.5`}
        onClick={() => input.current?.focus()}
      >
        {selected.map((t) => (
          <span key={t.slug} className="inline-flex items-center gap-1 rounded-full bg-brand/10 py-0.5 pl-3 pr-1 text-sm font-semibold text-brand" title={`/topic/${t.slug}`}>
            {t.name}
            {!bySlug.has(t.slug) && <span className="text-[10px] font-bold uppercase opacity-70">new</span>}
            <button
              type="button"
              aria-label={`Remove tag ${t.name}`}
              className="grid size-6 place-items-center rounded-full hover:bg-brand/20"
              onClick={() => setSelected(selected.filter((s) => s.slug !== t.slug))}
            >
              ×
            </button>
          </span>
        ))}
        <div className="relative min-w-[10rem] flex-1">
          <input
            ref={input}
            id="tags"
            lang="hi"
            value={text}
            onChange={(e) => {
              setText(e.target.value);
              setOpen(true);
              setActive(0);
              setNotice(e.target.value.trim().startsWith("#") ? "Website tags don't use # — that's for social hashtags (field below)." : "");
            }}
            onKeyDown={onKeyDown}
            onFocus={() => setOpen(true)}
            onBlur={() => setTimeout(() => setOpen(false), 150)}
            placeholder={selected.length ? "Add another…" : "e.g. नरेंद्र मोदी, Maharashtra Politics, Supreme Court"}
            className="w-full bg-transparent py-1 outline-none"
            role="combobox"
            aria-expanded={showList}
            aria-controls={listId}
            aria-autocomplete="list"
            autoComplete="off"
          />
          {showList && (
            <ul id={listId} role="listbox" className="absolute left-0 top-full z-20 mt-1 max-h-72 w-full min-w-[16rem] overflow-auto rounded-md border border-line bg-surface py-1 shadow-lg">
              {suggestions.map((t, i) => (
                <li
                  key={t.slug}
                  role="option"
                  aria-selected={i === active}
                  onMouseDown={(e) => {
                    e.preventDefault();
                    choose(i);
                  }}
                  className={`flex cursor-pointer items-baseline justify-between gap-3 px-3 py-2 text-sm ${i === active ? "bg-brand/10" : ""}`}
                >
                  <span className="font-semibold">{t.name}</span>
                  <span className="font-mono text-xs text-muted">{t.slug}</span>
                </li>
              ))}
              {canCreate && (
                <li
                  role="option"
                  aria-selected={active === suggestions.length}
                  onMouseDown={(e) => {
                    e.preventDefault();
                    addFromText();
                  }}
                  className={`cursor-pointer border-t border-line px-3 py-2 text-sm ${active === suggestions.length ? "bg-brand/10" : ""}`}
                >
                  + Create new tag “<b>{query}</b>” <span className="font-mono text-xs text-muted">/topic/{querySlug}</span>
                </li>
              )}
            </ul>
          )}
        </div>
      </div>
      {lookAlike && (
        <p className="mt-1 text-xs font-semibold text-amber-600">
          Similar tag exists: “{lookAlike.name}”. Pick it from the list to avoid a duplicate.
        </p>
      )}
      {notice && <p className="mt-1 text-xs font-semibold text-amber-600" role="status">{notice}</p>}
    </div>
  );
}
