import { requireStaff } from "@/lib/auth";
import { ActionForm, ConfirmForm, SubmitButton, inputCls } from "@/components/admin/forms";
import { deleteCategory, saveCategory } from "../../actions";
import type { Category } from "@/lib/types";
import { categoryPath } from "@/lib/utils";

export default async function CategoriesPage() {
  const { supabase } = await requireStaff();
  const { data } = await supabase.from("news_categories").select("*").order("sort_order");
  const categories = (data as Category[] | null) ?? [];
  const tops = categories.filter((c) => !c.parent_id);
  // Top-level categories followed by their sub-categories.
  const ordered = tops.flatMap((t) => [t, ...categories.filter((c) => c.parent_id === t.id)]);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-extrabold">Categories</h1>
        <p className="mt-1 text-sm text-muted">
          Top-level categories live at <code>/politics</code>; sub-categories at <code>/india/uttar-pradesh</code>. Names are
          shown on the site (Hindi); slugs are the English URL part.
        </p>
      </div>

      <section className="rounded-lg border border-line bg-surface p-5">
        <h2 className="mb-3 font-bold">Add a category</h2>
        <ActionForm action={saveCategory} resetOnSuccess className="grid gap-3 sm:grid-cols-2 lg:grid-cols-[1fr_1fr_1fr_80px_80px_auto] lg:items-end">
          <CategoryFields tops={tops} />
          <SubmitButton className="min-h-10">Add</SubmitButton>
        </ActionForm>
      </section>

      <section className="space-y-3">
        {ordered.map((c) => {
          const parent = c.parent_id ? categories.find((p) => p.id === c.parent_id) : null;
          return (
            <div key={c.id} data-row className={c.parent_id ? "ml-6 rounded-lg border border-line bg-surface p-4" : "rounded-lg border border-line bg-surface p-4"}>
              <p className="mb-2 text-xs text-muted">
                URL: <code>{categoryPath({ slug: c.slug, parent: parent ? { slug: parent.slug } : null })}</code>
              </p>
              <ActionForm action={saveCategory} className="grid gap-3 sm:grid-cols-2 lg:grid-cols-[1fr_1fr_1fr_80px_80px_auto] lg:items-end">
                <input type="hidden" name="id" value={c.id} />
                <CategoryFields c={c} tops={tops.filter((t) => t.id !== c.id)} />
                <SubmitButton variant="secondary" className="min-h-10">Save</SubmitButton>
              </ActionForm>
              <div className="mt-2 flex justify-end">
                <ConfirmForm
                  action={deleteCategory}
                  id={c.id}
                  message={`Delete the category “${c.name}”? Its stories will be left without a category.`}
                />
              </div>
            </div>
          );
        })}
        {ordered.length === 0 && <p className="rounded-lg bg-surface p-6 text-center text-muted">No categories yet.</p>}
      </section>
    </div>
  );
}

function CategoryFields({ c, tops }: { c?: Category; tops: Category[] }) {
  return (
    <>
      <label className="text-sm">
        <span className="mb-1 block font-semibold">Name (shown on site)</span>
        <input name="name" required lang="hi" defaultValue={c?.name} className={inputCls} placeholder="e.g. खेल" />
      </label>
      <label className="text-sm">
        <span className="mb-1 block font-semibold">Slug (English URL)</span>
        <input name="slug" defaultValue={c?.slug} className={`${inputCls} font-mono`} placeholder="sports" />
      </label>
      <label className="text-sm">
        <span className="mb-1 block font-semibold">Parent</span>
        <select name="parent_id" defaultValue={c?.parent_id ?? ""} className={inputCls}>
          <option value="">— None (top level) —</option>
          {tops.map((t) => (
            <option key={t.id} value={t.id}>{t.name}</option>
          ))}
        </select>
      </label>
      <label className="text-sm">
        <span className="mb-1 block font-semibold">Colour</span>
        <input name="color" type="color" defaultValue={c?.color ?? "#D7141A"} className="h-10 w-full cursor-pointer rounded-md border border-line bg-surface" />
      </label>
      <label className="text-sm">
        <span className="mb-1 block font-semibold">Order</span>
        <input name="sort_order" type="number" defaultValue={c?.sort_order ?? 0} className={inputCls} />
      </label>
      <div className="flex flex-wrap gap-4 text-sm sm:col-span-full lg:row-start-2">
        <label className="flex items-center gap-2">
          <input type="checkbox" name="show_in_nav" defaultChecked={c?.show_in_nav ?? true} className="size-4" /> Show in menu
        </label>
        <label className="flex items-center gap-2">
          <input type="checkbox" name="show_on_home" defaultChecked={c?.show_on_home ?? true} className="size-4" /> Homepage section
        </label>
      </div>
    </>
  );
}
