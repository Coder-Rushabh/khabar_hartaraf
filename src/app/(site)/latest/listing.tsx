import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { pageMetadata } from "@/lib/seo";
import { getLatestPage } from "@/lib/data";
import { Pagination } from "@/components/site/Pagination";
import { PageTitle, StoryList } from "@/components/site/StoryList";

/** /latest and /latest?page=N (served by p/[n] via the proxy rewrite). */
export function latestMetadata(page: number): Metadata {
  return pageMetadata({
    title: `ताज़ा खबरें${page > 1 ? ` – पेज ${page}` : ""}`,
    description: "सबसे नई हिंदी खबरें, मिनट-दर-मिनट।",
    path: page > 1 ? `/latest?page=${page}` : "/latest",
  });
}

export async function LatestListing({ page }: { page: number }) {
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
