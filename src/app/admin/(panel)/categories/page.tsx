import { requireStaff } from "@/lib/auth";
import { ActionForm, ConfirmForm, SubmitButton, inputCls } from "@/components/admin/forms";
import { deleteCategory, saveCategory } from "../../actions";
import type { Category } from "@/lib/types";

export default async function CategoriesPage() {
  const { supabase } = await requireStaff();
  const { data } = await supabase.from("news_categories").select("*").order("sort_order");
  const categories = (data as Category[] | null) ?? [];

  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-extrabold">श्रेणियाँ</h1>

      <section className="rounded-lg border border-line bg-surface p-5">
        <h2 className="mb-3 font-bold">नई श्रेणी</h2>
        <ActionForm action={saveCategory} resetOnSuccess className="grid gap-3 sm:grid-cols-[1fr_1fr_80px_80px_auto] sm:items-end">
          <CategoryFields />
          <SubmitButton>जोड़ें</SubmitButton>
        </ActionForm>
      </section>

      <section className="space-y-3">
        {categories.map((c) => (
          <div key={c.id} className="rounded-lg border border-line bg-surface p-4">
            <ActionForm action={saveCategory} className="grid gap-3 sm:grid-cols-[1fr_1fr_80px_80px_auto] sm:items-end">
              <input type="hidden" name="id" value={c.id} />
              <CategoryFields c={c} />
              <SubmitButton variant="secondary">सेव</SubmitButton>
            </ActionForm>
            <div className="mt-2 flex justify-end">
              <ConfirmForm action={deleteCategory} id={c.id} message={`"${c.name}" श्रेणी हटाएँ? इसकी खबरें बिना श्रेणी के रह जाएँगी।`} />
            </div>
          </div>
        ))}
      </section>
    </div>
  );
}

function CategoryFields({ c }: { c?: Category }) {
  return (
    <>
      <label className="text-sm">
        <span className="mb-1 block font-semibold">नाम</span>
        <input name="name" required defaultValue={c?.name} className={inputCls} placeholder="जैसे: खेल" />
      </label>
      <label className="text-sm">
        <span className="mb-1 block font-semibold">स्लग (URL)</span>
        <input name="slug" defaultValue={c?.slug} className={inputCls} placeholder="sports" />
      </label>
      <label className="text-sm">
        <span className="mb-1 block font-semibold">रंग</span>
        <input name="color" type="color" defaultValue={c?.color ?? "#c62828"} className="h-10 w-full cursor-pointer rounded-md border border-line bg-surface" />
      </label>
      <label className="text-sm">
        <span className="mb-1 block font-semibold">क्रम</span>
        <input name="sort_order" type="number" defaultValue={c?.sort_order ?? 0} className={inputCls} />
      </label>
      <div className="flex gap-4 text-sm sm:col-span-full sm:row-start-2">
        <label className="flex items-center gap-2">
          <input type="checkbox" name="show_in_nav" defaultChecked={c?.show_in_nav ?? true} className="size-4" /> मेन्यू में दिखाएँ
        </label>
        <label className="flex items-center gap-2">
          <input type="checkbox" name="show_on_home" defaultChecked={c?.show_on_home ?? true} className="size-4" /> होमपेज पर सेक्शन
        </label>
      </div>
    </>
  );
}
