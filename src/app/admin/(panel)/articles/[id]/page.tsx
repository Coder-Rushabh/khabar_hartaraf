import { notFound } from "next/navigation";
import { requireStaff } from "@/lib/auth";
import { ArticleForm } from "@/components/admin/ArticleForm";
import { ConfirmForm } from "@/components/admin/forms";
import { deleteArticle } from "../../../actions";
import type { Article, Category } from "@/lib/types";

export default async function EditArticle(props: PageProps<"/admin/articles/[id]">) {
  const { supabase } = await requireStaff();
  const { id } = await props.params;
  const sp = await props.searchParams;
  if (!/^[0-9a-f-]{36}$/i.test(id)) notFound();

  const [{ data: article }, { data: categories }] = await Promise.all([
    supabase.from("news_articles").select("*").eq("id", id).maybeSingle(),
    supabase.from("news_categories").select("*").order("sort_order"),
  ]);
  if (!article) notFound();

  return (
    <div className="space-y-5">
      <div className="flex items-center justify-between gap-3">
        <h1 className="text-2xl font-extrabold">खबर एडिट करें</h1>
        <ConfirmForm action={deleteArticle} id={id} label="खबर हटाएँ" />
      </div>
      <ArticleForm
        key={(article as Article).updated_at}
        article={article as Article}
        categories={(categories as Category[] | null) ?? []}
        savedNotice={Boolean(sp.saved)}
      />
    </div>
  );
}
