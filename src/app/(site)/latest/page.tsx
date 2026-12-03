import type { Metadata } from "next";
import { pageMetadata } from "@/lib/seo";
import { notFound } from "next/navigation";
import { getLatestPage } from "@/lib/data";
import { Pagination, pageParam } from "@/components/site/Pagination";
import { PageTitle, StoryList } from "@/components/site/StoryList";

export const instant = false;

export async function generateMetadata({ searchParams }: PageProps<"/latest">): Promise<Metadata> {
  const page = pageParam(await searchParams);
  return pageMetadata({
    title: `ताज़ा खबरें${page > 1 ? ` – पेज ${page}` : ""}`,
    description: "सबसे नई हिंदी खबरें, मिनट-दर-मिनट।",
    path: page > 1 ? `/latest?page=${page}` : "/latest",
  });
}

export default async function LatestPage({ searchParams }: PageProps<"/latest">) {
  const page = pageParam(await searchParams);
  const data = await getLatestPage(page, 24);
  if (page > data.pages) notFound();
  return (
    <div>
      <PageTitle title="ताज़ा खबरें" subtitle="सबसे नई खबरें सबसे ऊपर" />
      <StoryList items={data.items} />
      <Pagination basePath="/latest" page={page} pages={data.pages} />
    </div>
  );
}
