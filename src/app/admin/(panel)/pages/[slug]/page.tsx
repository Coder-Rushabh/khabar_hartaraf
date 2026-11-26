import { requireEditor } from "@/lib/auth";
import { ConfirmForm } from "@/components/admin/forms";
import { getSettings } from "@/lib/data";
import { TRUST_PAGES, defaultPageHtml } from "@/lib/trust-pages";
import type { StaticPage } from "@/lib/types";
import { deletePage } from "../../../actions";
import { PageEditor } from "./PageEditor";

export const metadata = { title: "Edit page" };

export default async function EditPage(props: PageProps<"/admin/pages/[slug]">) {
  const { supabase } = await requireEditor();
  const { slug } = await props.params;
  const sp = await props.searchParams;
  const isNew = slug === "new";
  const { data } = isNew ? { data: null } : await supabase.from("news_pages").select("*").eq("slug", slug).maybeSingle();
  const saved = data as StaticPage | null;
  const trust = TRUST_PAGES[slug];
  const settings = await getSettings();

  const initial = {
    slug: isNew ? "" : slug,
    title: saved?.title ?? trust?.title ?? "",
    body: saved?.body ?? (trust ? defaultPageHtml(slug, settings) : ""),
    seo_description: saved?.seo_description ?? trust?.description ?? "",
    is_published: saved?.is_published ?? true,
  };

  return (
    <div className="max-w-4xl space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-2xl font-extrabold">{isNew ? "New page" : `Edit /${slug}`}</h1>
        {saved && !trust && <ConfirmForm action={deletePage} id={slug} label="Delete page" message="Delete this page?" />}
      </div>
      {trust && !saved && (
        <p className="rounded-md bg-page p-3 text-sm text-muted">This page is showing the built-in starter text. Saving here replaces it with your version.</p>
      )}
      <PageEditor initial={initial} isNew={isNew} savedNotice={Boolean(sp.saved)} />
    </div>
  );
}
