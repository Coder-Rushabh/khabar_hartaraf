"use client";

import { useRouter } from "next/navigation";
import { useCallback, useEffect, useMemo } from "react";
import { CommandPalette, ShortcutHint, openCommandPalette, type Command } from "@/components/ui/CommandPalette";
import { getBrowserClient } from "@/lib/supabase/browser";
import type { Role } from "@/lib/types";
import { GROUPS, RANK } from "./AdminNav";

const isTyping = (el: EventTarget | null) =>
  el instanceof HTMLElement && (el.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(el.tagName));

/** ⌘K menu for the admin panel: every page you can open, plus story search. "N" starts a new story. */
export function AdminCommands({ role }: { role: Role }) {
  const router = useRouter();

  const commands = useMemo<Command[]>(
    () =>
      GROUPS.flatMap((g): Command[] =>
        g.items
          .filter((i) => RANK[role] >= RANK[i.min])
          .map((i) => ({
            id: i.href,
            label: i.label.replace(/^\+ /, ""),
            group: g.title,
            href: i.href,
            hint: i.href === "/admin/articles/new" ? "N" : undefined,
          })),
      ).concat({ id: "site", label: "View website", group: "Site", perform: () => window.open("/", "_blank") }),
    [role],
  );

  // Stories by headline (RLS limits reporters to what they may see).
  const search = useCallback(async (q: string, signal: AbortSignal): Promise<Command[]> => {
    const db = getBrowserClient();
    if (!db) return [];
    const term = q.replace(/[%_,()*"\\:]/g, " ").slice(0, 80);
    const { data } = await db
      .from("news_articles")
      .select("id,title,status")
      .ilike("title", `%${term}%`)
      .order("updated_at", { ascending: false })
      .limit(8)
      .abortSignal(signal);
    return ((data as { id: string; title: string; status: string }[] | null) ?? []).map((a) => ({
      id: a.id,
      label: `${a.title} · ${a.status}`,
      group: "Stories",
      href: `/admin/articles/${a.id}`,
    }));
  }, []);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "n" && !e.metaKey && !e.ctrlKey && !e.altKey && !isTyping(e.target)) {
        e.preventDefault();
        router.push("/admin/articles/new");
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [router]);

  return (
    <>
      <button
        type="button"
        onClick={openCommandPalette}
        className="inline-flex min-h-10 items-center gap-2 rounded-md border border-line px-3 text-sm text-muted hover:border-brand hover:text-ink"
      >
        <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" aria-hidden>
          <circle cx="11" cy="11" r="7" />
          <path d="m20 20-3.5-3.5" />
        </svg>
        <span className="hidden sm:inline">Search or jump to…</span>
        <ShortcutHint keys={["mod", "K"]} />
      </button>
      <CommandPalette
        commands={commands}
        search={search}
        labels={{ placeholder: "Search stories or go to a page…", empty: "Nothing found", searching: "Searching…", results: "Results", open: "Open" }}
      />
    </>
  );
}
