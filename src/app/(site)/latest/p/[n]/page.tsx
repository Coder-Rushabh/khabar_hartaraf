import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { pageSegment } from "@/components/site/Pagination";
import { LatestListing, latestMetadata } from "../../listing";

// Internal route for /latest?page=N (rewritten by src/proxy.ts); prerendered and cached.
export const instant = false;
export const ensureStatic = "navigation";
// Page 2 is prerendered at build time; deeper pages on first request, then cached.
export const generateStaticParams = () => [{ n: "2" }];

export async function generateMetadata({ params }: PageProps<"/latest/p/[n]">): Promise<Metadata> {
  const page = pageSegment((await params).n);
  return page ? latestMetadata(page) : { title: "पेज नहीं मिला" };
}

export default async function LatestPagedPage({ params }: PageProps<"/latest/p/[n]">) {
  const page = pageSegment((await params).n);
  if (!page) notFound();
  return <LatestListing page={page} />;
}
