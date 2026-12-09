import type { Metadata } from "next";
import { getAuthors } from "@/lib/data";
import { AuthorListing, authorMetadata } from "./listing";

export const instant = false;
// Fully prerendered: never reads the request. ?page=N is rewritten to ./p/[n] by src/proxy.ts.
export const ensureStatic = "navigation";

export async function generateStaticParams() {
  const authors = await getAuthors();
  return authors.length ? authors.map((a) => ({ slug: a.slug })) : [{ slug: "desk" }];
}

export async function generateMetadata({ params }: PageProps<"/author/[slug]">): Promise<Metadata> {
  return authorMetadata((await params).slug, 1);
}

export default async function AuthorPage({ params }: PageProps<"/author/[slug]">) {
  return <AuthorListing rawSlug={(await params).slug} page={1} />;
}
