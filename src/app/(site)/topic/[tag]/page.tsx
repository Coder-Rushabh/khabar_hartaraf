import type { Metadata } from "next";
import { getLatest } from "@/lib/data";
import { TopicListing, topicMetadata } from "./listing";

// Resolve on the server before streaming: real 404s and real permanent redirects.
export const instant = false;
// Fully prerendered: never reads the request. ?page=N is rewritten to ./p/[n] by src/proxy.ts.
export const ensureStatic = "navigation";

export async function generateStaticParams() {
  const latest = await getLatest(1);
  return [{ tag: latest[0]?.category?.slug ?? "news" }];
}

export async function generateMetadata({ params }: PageProps<"/topic/[tag]">): Promise<Metadata> {
  return topicMetadata((await params).tag, 1);
}

export default async function TopicPage({ params }: PageProps<"/topic/[tag]">) {
  return <TopicListing rawTag={(await params).tag} page={1} />;
}
