"use server";

import { refresh } from "next/cache";
import { requireEditor } from "@/lib/auth";
import { fetchAllSources, fetchSource } from "@/lib/desk/feeds";
import { startWorker } from "@/lib/desk/runner";
import { bool, nullable, str, type FormState } from "@/lib/form";
import type { FeedSource } from "@/lib/types";

const LANGUAGES = ["hi", "en", "mr", "same"] as const;

function refreshDesk() {
  refresh();
}

// ---------------------------------------------------------------- sources

export async function saveFeedSource(_: FormState, fd: FormData): Promise<FormState> {
  const { supabase } = await requireEditor();
  const id = str(fd, "id");
  const name = str(fd, "name");
  const url = str(fd, "url");
  if (!name) return { error: "Give the source a name." };
  try {
    const u = new URL(url);
    if (!["http:", "https:"].includes(u.protocol)) throw new Error();
  } catch {
    return { error: "Enter the full feed address, starting with https://" };
  }
  const language = (LANGUAGES as readonly string[]).includes(str(fd, "language")) ? str(fd, "language") : "hi";
  const row = { name, url, language, category_id: nullable(fd, "category_id"), is_active: id ? bool(fd, "is_active") : true };

  const { data, error } = id
    ? await supabase.from("news_feed_sources").update(row).eq("id", id).select("*").single()
    : await supabase.from("news_feed_sources").insert(row).select("*").single();
  if (error) return { error: error.code === "23505" ? "This feed is already added." : error.message };

  // Try the feed straight away so a wrong address shows up now, not later.
  const result = await fetchSource(supabase, data as FeedSource);
  refreshDesk();
  if (result.error) return { ok: true, message: `Saved, but the feed could not be read: ${result.error}` };
  return { ok: true, message: `Saved ✓ — ${result.added} new item${result.added === 1 ? "" : "s"} fetched.` };
}

export async function toggleFeedSource(fd: FormData) {
  const { supabase } = await requireEditor();
  await supabase.from("news_feed_sources").update({ is_active: str(fd, "active") === "1" }).eq("id", str(fd, "id"));
  refreshDesk();
}

export async function deleteFeedSource(fd: FormData) {
  const { supabase } = await requireEditor();
  await supabase.from("news_feed_sources").delete().eq("id", str(fd, "id"));
  refreshDesk();
}

// ---------------------------------------------------------------- fetching

export async function fetchFeeds(): Promise<FormState> {
  const { supabase } = await requireEditor();
  const results = await fetchAllSources(supabase);
  refreshDesk();
  if (results.length === 0) return { error: "No active feed sources. Add one under Feed sources." };
  const added = results.reduce((n, r) => n + r.added, 0);
  const failed = results.filter((r) => r.error);
  const msg = `Checked ${results.length} feed${results.length === 1 ? "" : "s"} — ${added} new item${added === 1 ? "" : "s"}.`;
  if (failed.length) {
    return { ok: true, message: `${msg} Could not read: ${failed.map((f) => `${f.source} (${f.error})`).join("; ")}` };
  }
  return { ok: true, message: msg };
}

// ---------------------------------------------------------------- review

/**
 * Bulk decision on selected items.
 *   approve → queued for the local worker
 *   reject  → hidden from the inbox
 *   retry   → a failed item goes back into the queue
 *   restore → a rejected item goes back to "new"
 */
export async function reviewItems(fd: FormData) {
  const { supabase, user } = await requireEditor();
  const ids = fd.getAll("ids").filter((v): v is string => typeof v === "string" && /^[0-9a-f-]{36}$/i.test(v));
  const decision = str(fd, "decision");
  if (ids.length === 0) return;

  const items = supabase.from("news_feed_items");
  if (decision === "approve") {
    await items
      .update({ status: "approved", approved_by: user.id, approved_at: new Date().toISOString(), error: null })
      .in("id", ids)
      .in("status", ["new", "rejected"]);
  } else if (decision === "reject") {
    await items.update({ status: "rejected" }).in("id", ids).in("status", ["new", "approved", "failed"]);
  } else if (decision === "retry") {
    await items
      .update({ status: "approved", approved_by: user.id, approved_at: new Date().toISOString(), error: null, attempts: 0 })
      .in("id", ids)
      .in("status", ["failed", "drafted"]);
  } else if (decision === "restore") {
    await items.update({ status: "new" }).in("id", ids).eq("status", "rejected");
  }
  // New work in the queue → start the writer on this computer (no-op if already running or not possible here).
  if (decision === "approve" || decision === "retry") startWorker();
  refreshDesk();
}

/** "Start writer" button. */
export async function startDeskWorker() {
  await requireEditor();
  startWorker();
  refreshDesk();
}

/** Remove old rejected items so the list stays short. */
export async function clearRejected() {
  const { supabase } = await requireEditor();
  await supabase.from("news_feed_items").delete().eq("status", "rejected");
  refreshDesk();
}
