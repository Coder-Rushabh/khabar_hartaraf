"use client";

import { useCallback, useMemo } from "react";
import { CommandPalette, type Command } from "@/components/ui/CommandPalette";
import type { MenuSection } from "./MobileMenu";

const QUICK = [
  { name: "होम", href: "/" },
  { name: "ताज़ा खबरें", href: "/latest" },
  { name: "ट्रेंडिंग", href: "/trending" },
  { name: "वीडियो", href: "/video" },
];

function toggleTheme() {
  const next = !document.documentElement.classList.contains("dark");
  document.documentElement.classList.toggle("dark", next);
  localStorage.setItem("theme", next ? "dark" : "light");
}

/** Reader's ⌘K / Ctrl+K (or "/") menu: search headlines, jump to any section. */
export function SiteCommands({ sections }: { sections: MenuSection[] }) {
  const commands = useMemo<Command[]>(
    () => [
      ...QUICK.map((q) => ({ id: q.href, label: q.name, group: "पेज", href: q.href })),
      ...sections.flatMap((s) => [
        { id: s.href, label: s.name, group: "सेक्शन", href: s.href },
        ...s.children.map((c) => ({ id: c.href, label: `${s.name} › ${c.name}`, group: "सेक्शन", href: c.href })),
      ]),
      { id: "theme", label: "डार्क / लाइट मोड बदलें", group: "सेटिंग", perform: toggleTheme, keywords: "dark light theme" },
    ],
    [sections],
  );

  const search = useCallback(async (q: string, signal: AbortSignal): Promise<Command[]> => {
    const res = await fetch(`/api/suggest?q=${encodeURIComponent(q)}`, { signal });
    const rows: { title: string; href: string }[] = res.ok ? await res.json() : [];
    return [
      ...rows.map((r) => ({ id: r.href, label: r.title, group: "खबरें", href: r.href })),
      { id: `all:${q}`, label: `“${q}” के सभी नतीजे देखें`, group: "खबरें", href: `/search?q=${encodeURIComponent(q)}` },
    ];
  }, []);

  return (
    <CommandPalette
      commands={commands}
      search={search}
      fallbackHref={(q) => `/search?q=${encodeURIComponent(q)}`}
      labels={{ placeholder: "खबर खोजें या सेक्शन पर जाएँ…", empty: "कुछ नहीं मिला", searching: "खोज रहे हैं…", results: "नतीजे", open: "खोलें" }}
    />
  );
}
