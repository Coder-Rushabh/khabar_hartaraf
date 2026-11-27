import { requireStaff } from "@/lib/auth";
import { ArticleForm } from "@/components/admin/ArticleForm";
import type { Category } from "@/lib/types";

export default async function NewArticle() {
  const { supabase, profile } = await requireStaff();
  const { data } = await supabase.from("news_categories").select("*").order("sort_order");
  return (
    <div className="space-y-5">
      <h1 className="text-2xl font-extrabold">New story</h1>
      <ArticleForm categories={(data as Category[] | null) ?? []} role={profile.role} />
    </div>
  );
}
