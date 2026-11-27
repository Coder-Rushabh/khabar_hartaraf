import { requireEditor } from "@/lib/auth";
import { ActionForm, ConfirmForm, SubmitButton, inputCls } from "@/components/admin/forms";
import { deleteMenuItem, moveMenuItem, saveMenuItem } from "../../actions";
import type { MenuItem } from "@/lib/types";

export const metadata = { title: "Menus" };

const MENUS = [
  { key: "header", title: "Header menu (red bar)", empty: "Empty = the categories marked “Show in menu” + Video are shown automatically." },
  { key: "footer", title: "Footer “जानकारी” column", empty: "Empty = all legal & trust pages are listed automatically." },
] as const;

export default async function MenusPage() {
  const { supabase } = await requireEditor();
  const { data } = await supabase.from("news_menu_items").select("*").order("sort_order");
  const items = (data as MenuItem[] | null) ?? [];
  const btn = "grid size-9 place-items-center rounded-md border border-line hover:border-brand disabled:opacity-30";

  return (
    <div className="max-w-4xl space-y-6">
      <div>
        <h1 className="text-2xl font-extrabold">Menus</h1>
        <p className="mt-1 text-sm text-muted">Links can point to this site (<code>/politics</code>, <code>/topic/election-2026</code>) or elsewhere (<code>https://…</code>).</p>
      </div>
      {MENUS.map((menu) => {
        const list = items.filter((i) => i.menu === menu.key);
        const order = list.map((i) => i.id).join(",");
        return (
          <section key={menu.key} className="rounded-lg border border-line bg-surface p-5">
            <h2 className="font-bold">{menu.title}</h2>
            {list.length === 0 && <p className="mt-1 text-sm text-muted">{menu.empty}</p>}
            <ol className="mt-3 divide-y divide-line">
              {list.map((m, i) => (
                <li key={m.id} className="flex flex-wrap items-center gap-2 py-2">
                  {(["up", "down"] as const).map((dir) => (
                    <form key={dir} action={moveMenuItem}>
                      <input type="hidden" name="id" value={m.id} />
                      <input type="hidden" name="dir" value={dir} />
                      <input type="hidden" name="order" value={order} />
                      <button className={btn} disabled={dir === "up" ? i === 0 : i === list.length - 1} aria-label={`Move ${dir}`}>{dir === "up" ? "↑" : "↓"}</button>
                    </form>
                  ))}
                  <ActionForm action={saveMenuItem} className="flex flex-1 flex-wrap items-center gap-2">
                    <input type="hidden" name="id" value={m.id} />
                    <input type="hidden" name="menu" value={menu.key} />
                    <input name="label" lang="hi" defaultValue={m.label} aria-label="Label" className={`${inputCls} w-40 py-1.5 text-sm`} />
                    <input name="url" defaultValue={m.url} aria-label="Link" className={`${inputCls} min-w-40 flex-1 py-1.5 font-mono text-sm`} />
                    <label className="flex items-center gap-1 text-xs"><input type="checkbox" name="new_tab" defaultChecked={m.new_tab} /> New tab</label>
                    <SubmitButton variant="secondary" className="px-3 py-1.5 text-xs">Save</SubmitButton>
                  </ActionForm>
                  <ConfirmForm action={deleteMenuItem} id={m.id} label="Remove" message={`Remove “${m.label}” from the menu?`} />
                </li>
              ))}
            </ol>
            <ActionForm action={saveMenuItem} resetOnSuccess className="mt-3 flex flex-wrap items-center gap-2 border-t border-line pt-3">
              <input type="hidden" name="menu" value={menu.key} />
              <input name="label" lang="hi" required placeholder="Label (Hindi)" aria-label="Label" className={`${inputCls} w-40`} />
              <input name="url" required placeholder="/politics or https://…" aria-label="Link" className={`${inputCls} min-w-40 flex-1 font-mono`} />
              <label className="flex items-center gap-1 text-xs"><input type="checkbox" name="new_tab" /> New tab</label>
              <SubmitButton className="min-h-10">Add link</SubmitButton>
            </ActionForm>
          </section>
        );
      })}
    </div>
  );
}
