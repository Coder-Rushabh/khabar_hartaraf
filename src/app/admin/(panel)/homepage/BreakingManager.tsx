import Link from "next/link";
import { ActionForm, ConfirmForm, SubmitButton, inputCls } from "@/components/admin/forms";
import { deleteBreakingItem, moveBreakingItem, saveBreakingItem, setBreakingStrip } from "../../actions";
import type { BreakingItem } from "@/lib/types";
import { adminDate } from "@/lib/utils";

const EXPIRY = [
  ["never", "Never"],
  ["1", "1 hour"],
  ["3", "3 hours"],
  ["6", "6 hours"],
  ["12", "12 hours"],
  ["24", "24 hours"],
  ["48", "2 days"],
  ["168", "1 week"],
] as const;

/**
 * Admin → Homepage: the breaking-news ticker. On/off, the headlines editors
 * write here (add / edit / reorder / hide / delete, optional auto-expiry), and
 * the stories marked "Breaking news strip" that follow them.
 */
export function BreakingManager({
  on,
  items,
  tableReady,
  stories,
  now,
}: {
  on: boolean;
  items: BreakingItem[];
  tableReady: boolean;
  stories: { id: string; title: string }[];
  now: number;
}) {
  const order = items.map((i) => i.id).join(",");
  const btn = "grid size-9 place-items-center rounded-md border border-line hover:border-brand disabled:opacity-30";
  const live = items.filter((i) => i.is_active && !(i.expires_at && Date.parse(i.expires_at) <= now)).length + stories.length;

  return (
    <section className="rounded-lg border border-line bg-surface p-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="font-bold">Breaking news ticker</h2>
          <p className="text-sm text-muted">
            The moving strip at the top of the homepage: currently <b>{on ? "ON" : "OFF"}</b>
            {on && <>, showing {live} headline{live === 1 ? "" : "s"}</>}. Headlines below come first, then stories marked “Breaking news strip”.
          </p>
        </div>
        <form action={setBreakingStrip}>
          <input type="hidden" name="on" value={on ? "0" : "1"} />
          <SubmitButton variant={on ? "secondary" : "primary"}>{on ? "Turn off" : "Turn on"}</SubmitButton>
        </form>
      </div>

      {!tableReady && (
        <p className="mt-3 rounded-md bg-amber-500/10 p-3 text-sm text-amber-700 dark:text-amber-300">
          To write headlines here, run the database update <code>supabase/migrations/20261206000000_breaking_headlines.sql</code>.
          Until then the ticker shows only stories marked “Breaking news strip”.
        </p>
      )}

      {tableReady && (
        <>
          <ol className="mt-4 divide-y divide-line">
            {items.map((item, i) => {
              const expired = !!item.expires_at && Date.parse(item.expires_at) <= now;
              return (
                <li key={item.id} className={`flex flex-wrap items-center gap-2 py-2.5 ${!item.is_active || expired ? "opacity-60" : ""}`}>
                  {(["up", "down"] as const).map((dir) => (
                    <form key={dir} action={moveBreakingItem}>
                      <input type="hidden" name="id" value={item.id} />
                      <input type="hidden" name="dir" value={dir} />
                      <input type="hidden" name="order" value={order} />
                      <button className={btn} disabled={dir === "up" ? i === 0 : i === items.length - 1} aria-label={`Move ${dir}`}>
                        {dir === "up" ? "↑" : "↓"}
                      </button>
                    </form>
                  ))}
                  <ActionForm action={saveBreakingItem} className="flex min-w-0 flex-1 flex-wrap items-center gap-2">
                    <input type="hidden" name="id" value={item.id} />
                    <input name="text" lang="hi" required maxLength={300} defaultValue={item.text} aria-label="Headline" className={`${inputCls} min-w-56 flex-[2] py-1.5 text-sm`} />
                    <input name="url" defaultValue={item.url ?? ""} placeholder="Link (optional)" aria-label="Link" className={`${inputCls} min-w-40 flex-1 py-1.5 font-mono text-xs`} />
                    <select name="expires" defaultValue="keep" aria-label="Auto-remove" className={`${inputCls} w-auto py-1.5 text-xs`}>
                      <option value="keep">
                        {item.expires_at ? (expired ? `Expired ${adminDate(item.expires_at)}` : `Until ${adminDate(item.expires_at)}`) : "No expiry"}
                      </option>
                      {EXPIRY.map(([v, label]) => (
                        <option key={v} value={v}>{v === "never" ? "Never expire" : `Expire in ${label}`}</option>
                      ))}
                    </select>
                    <label className="flex items-center gap-1 text-xs">
                      <input type="checkbox" name="is_active" defaultChecked={item.is_active} /> Show
                    </label>
                    <SubmitButton variant="secondary" className="px-3 py-1.5 text-xs">Save</SubmitButton>
                  </ActionForm>
                  <ConfirmForm action={deleteBreakingItem} id={item.id} label="Delete" />
                </li>
              );
            })}
          </ol>

          <ActionForm action={saveBreakingItem} resetOnSuccess className="mt-3 flex flex-wrap items-center gap-2 border-t border-line pt-3">
            <input name="text" lang="hi" required maxLength={300} placeholder="New breaking headline (Hindi)" aria-label="New headline" className={`${inputCls} min-w-56 flex-[2]`} />
            <input name="url" placeholder="/section/story or https://… (optional)" aria-label="Link" className={`${inputCls} min-w-40 flex-1 font-mono text-sm`} />
            <select name="expires" defaultValue="24" aria-label="Auto-remove after" className={`${inputCls} w-auto text-sm`}>
              {EXPIRY.map(([v, label]) => (
                <option key={v} value={v}>{v === "never" ? "Keep until removed" : `Remove after ${label}`}</option>
              ))}
            </select>
            <SubmitButton className="min-h-10">Add headline</SubmitButton>
          </ActionForm>
        </>
      )}

      <div className="mt-4 border-t border-line pt-3 text-sm">
        <p className="font-semibold">Stories marked “Breaking news strip”, last 24 hours ({stories.length})</p>
        {stories.length === 0 ? (
          <p className="text-muted">None. Tick “Breaking news strip” on a story to add it here.</p>
        ) : (
          <ul className="mt-1 space-y-1" lang="hi">
            {stories.map((s) => (
              <li key={s.id}>
                <Link href={`/admin/articles/${s.id}`} className="hover:text-brand hover:underline">{s.title}</Link>
              </li>
            ))}
          </ul>
        )}
      </div>
    </section>
  );
}
