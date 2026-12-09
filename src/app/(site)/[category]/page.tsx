import type { Metadata } from "next";
import { getCategories } from "@/lib/data";
import { SectionPage, categoryMetadata } from "./listing";

// Resolve on the server before streaming so missing pages get a real 404
// and moved pages a real permanent redirect (not a client-side hop).
export const instant = false;
// Fully prerendered: never reads the request. ?page=N is rewritten to ./p/[n] by src/proxy.ts.
export const ensureStatic = "navigation";

export async function generateStaticParams() {
  const categories = (await getCategories()).filter((c) => !c.parent_id);
  return categories.length ? categories.map((c) => ({ category: c.slug })) : [{ category: "national" }];
}

export async function generateMetadata({ params }: PageProps<"/[category]">): Promise<Metadata> {
  return categoryMetadata((await params).category, 1);
}

export default async function CategoryPage({ params }: PageProps<"/[category]">) {
  return <SectionPage rawSlug={(await params).category} page={1} />;
}
