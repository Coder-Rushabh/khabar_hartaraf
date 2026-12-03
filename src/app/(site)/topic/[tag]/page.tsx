import type { Metadata } from "next";
import { pageMetadata } from "@/lib/seo";
import { notFound, permanentRedirect } from "next/navigation";
import { getByTag, getLatest } from "@/lib/data";
import { Pagination, pageParam } from "@/components/site/Pagination";
import { PageTitle, StoryList } from "@/components/site/StoryList";
import { safeDecode, slugify, topicPath } from "@/lib/utils";

export const instant = false;

export async function generateStaticParams() {
  const latest = await getLatest(1);
  return [{ tag: latest[0]?.category?.slug ?? "news" }];
}

export async function generateMetadata({ params, searchParams }: PageProps<"/topic/[tag]">): Promise<Metadata> {
  const tag = safeDecode((await params).tag);
  const page = pageParam(await searchParams);
  return pageMetadata({
    title: `${tag} से जुड़ी खबरें${page > 1 ? ` – पेज ${page}` : ""}`,
    description: `${tag} से जुड़ी सभी ताज़ा खबरें।`,
    path: topicPath(tag) + (page > 1 ? `?page=${page}` : ""),
  });
}

export default async function TopicPage({ params, searchParams }: PageProps<"/topic/[tag]">) {
  const raw = safeDecode((await params).tag);
  const tag = slugify(raw);
  if (tag && tag !== raw) permanentRedirect(topicPath(tag)); // e.g. /topic/Election%202026 → /topic/election-2026
  const page = pageParam(await searchParams);
  const data = await getByTag(tag, page);
  if (data.total === 0 || page > data.pages) notFound();
  return (
    <div>
      <PageTitle title={`#${tag}`} subtitle={`${data.total} खबरें`} />
      <StoryList items={data.items} />
      <Pagination basePath={topicPath(tag)} page={page} pages={data.pages} />
    </div>
  );
}
