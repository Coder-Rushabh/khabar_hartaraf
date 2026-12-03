import type { Metadata } from "next";
import { notFound, permanentRedirect } from "next/navigation";
import { getCategories, getCategoryPage, getPage, getRedirect } from "@/lib/data";
import { TrustPageView } from "@/lib/trust-pages";
import { CategoryListing } from "@/components/site/CategoryListing";
import { pageParam } from "@/components/site/Pagination";
import { categoryPath, safeDecode } from "@/lib/utils";
import { pageMetadata } from "@/lib/seo";

// Resolve on the server before streaming so missing pages get a real 404
// and moved pages a real permanent redirect (not a client-side hop).
export const instant = false;

const PER_PAGE = 13;

export async function generateStaticParams() {
  const categories = (await getCategories()).filter((c) => !c.parent_id);
  return categories.length ? categories.map((c) => ({ category: c.slug })) : [{ category: "national" }];
}

export async function generateMetadata({ params, searchParams }: PageProps<"/[category]">): Promise<Metadata> {
  const slug = safeDecode((await params).category);
  const page = pageParam(await searchParams);
  const { category } = await getCategoryPage(slug, 1, 1);
  if (!category) {
    const custom = await getPage(slug); // custom page from Admin → Pages
    return custom
      ? pageMetadata({ title: custom.title, description: custom.seo_description || `${custom.title} – खबर हरतरफ`, path: `/${slug}` })
      : { title: "पेज नहीं मिला" };
  }
  const canonical = categoryPath(category) + (page > 1 ? `?page=${page}` : "");
  return pageMetadata({
    title: `${category.name} की ताज़ा खबरें${page > 1 ? ` – पेज ${page}` : ""}`,
    description: category.description || `${category.name} से जुड़ी सभी ताज़ा हिंदी खबरें पढ़ें।`,
    path: canonical,
    alternates: { types: { "application/rss+xml": `${categoryPath(category)}/feed.xml` } },
  });
}

export default async function CategoryPage({ params, searchParams }: PageProps<"/[category]">) {
  const slug = safeDecode((await params).category);
  const page = pageParam(await searchParams);
  const data = await getCategoryPage(slug, page, PER_PAGE);

  if (!data.category) {
    if (await getPage(slug)) return <TrustPageView slug={slug} />;
    const to = await getRedirect(`/${slug}`);
    if (to) permanentRedirect(to);
    notFound();
  }
  // A sub-category always lives under its parent: /india/uttar-pradesh
  if (data.category.parent) permanentRedirect(categoryPath(data.category));
  if (page > data.articles.pages) notFound();

  return <CategoryListing data={data} />;
}
