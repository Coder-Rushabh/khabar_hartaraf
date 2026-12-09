import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getAuthors } from "@/lib/data";
import { pageSegment } from "@/components/site/Pagination";
import { AuthorListing, authorMetadata } from "../../listing";

// Internal route for /author/<slug>?page=N (rewritten by src/proxy.ts); prerendered and cached.
export const instant = false;
export const ensureStatic = "navigation";

export async function generateStaticParams() {
  const authors = await getAuthors();
  return authors.length ? authors.map((a) => ({ slug: a.slug, n: "2" })) : [{ slug: "desk", n: "2" }];
}

export async function generateMetadata({ params }: PageProps<"/author/[slug]/p/[n]">): Promise<Metadata> {
  const { slug, n } = await params;
  const page = pageSegment(n);
  return page ? authorMetadata(slug, page) : { title: "पेज नहीं मिला" };
}

export default async function AuthorPagedPage({ params }: PageProps<"/author/[slug]/p/[n]">) {
  const { slug, n } = await params;
  const page = pageSegment(n);
  if (!page) notFound();
  return <AuthorListing rawSlug={slug} page={page} />;
}
