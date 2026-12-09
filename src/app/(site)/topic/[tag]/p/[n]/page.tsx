import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getLatest } from "@/lib/data";
import { pageSegment } from "@/components/site/Pagination";
import { TopicListing, topicMetadata } from "../../listing";

// Internal route for /topic/<tag>?page=N (rewritten by src/proxy.ts); prerendered and cached.
export const instant = false;
export const ensureStatic = "navigation";

// Topics are generated on first request, then cached.
export async function generateStaticParams() {
  const latest = await getLatest(1);
  return [{ tag: latest[0]?.category?.slug ?? "news", n: "2" }];
}

export async function generateMetadata({ params }: PageProps<"/topic/[tag]/p/[n]">): Promise<Metadata> {
  const { tag, n } = await params;
  const page = pageSegment(n);
  return page ? topicMetadata(tag, page) : { title: "पेज नहीं मिला" };
}

export default async function TopicPagedPage({ params }: PageProps<"/topic/[tag]/p/[n]">) {
  const { tag, n } = await params;
  const page = pageSegment(n);
  if (!page) notFound();
  return <TopicListing rawTag={tag} page={page} />;
}
