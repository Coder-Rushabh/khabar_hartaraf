import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getCategories, getCategoryPage } from "@/lib/data";
import { CategoryListing } from "@/components/site/CategoryListing";
import { pageSegment } from "@/components/site/Pagination";
import { safeDecode } from "@/lib/utils";
import { SUBCATEGORY_PER_PAGE, subcategoryMetadata } from "../../subcategory";

// Internal route for /<section>/<sub-category>?page=N (rewritten by src/proxy.ts); prerendered and cached.
export const instant = false;
export const ensureStatic = "navigation";

/** Page 2 of each sub-category is prerendered at build time; deeper pages on first request, then cached. */
export async function generateStaticParams() {
  const all = await getCategories();
  const params = all.flatMap((c) => {
    const parent = all.find((p) => p.id === c.parent_id);
    return parent ? [{ category: parent.slug, slug: c.slug, n: "2" }] : [];
  });
  return params.length ? params : [{ category: "india", slug: "placeholder", n: "2" }];
}

/** The sub-category's page `n`, or null when the URL isn't a real sub-category page. */
async function load(params: PageProps<"/[category]/[slug]/p/[n]">["params"]) {
  const { category, slug, n } = await params;
  const page = pageSegment(n);
  if (!page) return null;
  const data = await getCategoryPage(safeDecode(slug), page, SUBCATEGORY_PER_PAGE);
  if (data.category?.parent?.slug !== safeDecode(category) || page > data.articles.pages) return null;
  return { data, page };
}

export async function generateMetadata({ params }: PageProps<"/[category]/[slug]/p/[n]">): Promise<Metadata> {
  const r = await load(params);
  return r ? subcategoryMetadata(r.data.category!, r.page) : { title: "पेज नहीं मिला" };
}

export default async function SubcategoryPagedPage({ params }: PageProps<"/[category]/[slug]/p/[n]">) {
  const r = await load(params);
  if (!r) notFound();
  return <CategoryListing data={r.data} />;
}
