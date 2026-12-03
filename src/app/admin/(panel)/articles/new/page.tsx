import { requireStaff } from "@/lib/auth";
import { ArticleForm } from "@/components/admin/ArticleForm";
import type { TagOption } from "@/components/admin/TagInput";
import type { Category } from "@/lib/types";

export default async function NewArticle() {
  const { supabase, profile } = await requireStaff();
  const [{ data }, { data: tagRows }] = await Promise.all([
    supabase.from("news_categories").select("*").order("sort_order"),
    supabase.from("news_tags").select("slug,name").order("name").limit(10000), // null until the tags migration has run
  ]);
  return (
    <div className="space-y-5">
      <h1 className="text-2xl font-extrabold">New story</h1>
      {/* A fresh key per visit: retrying the same submit can't create a second story. */}
      <ArticleForm categories={(data as Category[] | null) ?? []} allTags={(tagRows as TagOption[] | null) ?? []} role={profile.role} idempotencyKey={crypto.randomUUID()} />
    </div>
  );
}
