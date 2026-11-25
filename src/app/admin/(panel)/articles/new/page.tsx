import { requireStaff } from "@/lib/auth";
import { ArticleForm } from "@/components/admin/ArticleForm";
import type { Category } from "@/lib/types";

export default async function NewArticle() {
  const { supabase } = await requireStaff();
  const { data } = await supabase.from("news_categories").select("*").order("sort_order");
  return (
    <div className="space-y-5">
      <h1 className="text-2xl font-extrabold">नई खबर</h1>
      <ArticleForm categories={(data as Category[] | null) ?? []} />
    </div>
  );
}
