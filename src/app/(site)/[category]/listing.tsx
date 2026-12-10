import type { Metadata } from "next";
import { notFound, permanentRedirect } from "next/navigation";
import { getCategoryPage, getPage, getRedirect } from "@/lib/data";
import { TrustPageView } from "@/lib/trust-pages";
import { CategoryListing } from "@/components/site/CategoryListing";
import { categoryPath, safeDecode } from "@/lib/utils";
import { pageMetadata, pagedDescription } from "@/lib/seo";

export const CATEGORY_PER_PAGE = 13;

/** /<section>, and /<section>?page=N (served by p/[n] via the proxy rewrite). */
export async function categoryMetadata(rawSlug: string, page: number): Promise<Metadata> {
  const slug = safeDecode(rawSlug);
  const { category } = await getCategoryPage(slug, 1, 1);
  if (!category) {
    const custom = page === 1 ? await getPage(slug) : null; // custom page from Admin → Pages
    return custom
      ? pageMetadata({ title: custom.title, description: custom.seo_description || `${custom.title} – खबर हरतरफ`, path: `/${slug}` })
      : { title: "पेज नहीं मिला" };
  }
  return pageMetadata({
    title: `${category.name} की ताज़ा खबरें${page > 1 ? ` – पेज ${page}` : ""}`,
    description: pagedDescription(category.description || `${category.name} से जुड़ी सभी ताज़ा हिंदी खबरें पढ़ें।`, page),
    path: categoryPath(category) + (page > 1 ? `?page=${page}` : ""),
    alternates: { types: { "application/rss+xml": `${categoryPath(category)}/feed.xml` } },
  });
}

export async function SectionPage({ rawSlug, page }: { rawSlug: string; page: number }) {
  const slug = safeDecode(rawSlug);
  const data = await getCategoryPage(slug, page, CATEGORY_PER_PAGE);

  if (!data.category) {
    if (page === 1) {
      if (await getPage(slug)) return <TrustPageView slug={slug} />;
      const to = await getRedirect(`/${slug}`);
      if (to) permanentRedirect(to);
    }
    notFound();
  }
  // A sub-category always lives under its parent: /india/uttar-pradesh
  if (data.category.parent) permanentRedirect(categoryPath(data.category) + (page > 1 ? `?page=${page}` : ""));
  if (page > data.articles.pages) notFound();

  return <CategoryListing data={data} />;
}
