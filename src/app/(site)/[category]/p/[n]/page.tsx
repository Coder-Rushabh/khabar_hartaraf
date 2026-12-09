import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getCategories } from "@/lib/data";
import { pageSegment } from "@/components/site/Pagination";
import { SectionPage, categoryMetadata } from "../../listing";

// Internal route for /<section>?page=N (rewritten by src/proxy.ts); prerendered and cached.
export const instant = false;
export const ensureStatic = "navigation";

export async function generateStaticParams() {
  const top = (await getCategories()).filter((c) => !c.parent_id);
  return top.length ? top.map((c) => ({ category: c.slug, n: "2" })) : [{ category: "national", n: "2" }];
}

export async function generateMetadata({ params }: PageProps<"/[category]/p/[n]">): Promise<Metadata> {
  const { category, n } = await params;
  const page = pageSegment(n);
  return page ? categoryMetadata(category, page) : { title: "पेज नहीं मिला" };
}

export default async function CategoryPagedPage({ params }: PageProps<"/[category]/p/[n]">) {
  const { category, n } = await params;
  const page = pageSegment(n);
  if (!page) notFound();
  return <SectionPage rawSlug={category} page={page} />;
}
