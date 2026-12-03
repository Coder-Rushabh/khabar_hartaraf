import type { Metadata } from "next";
import { pageMetadata, truncateWords } from "@/lib/seo";
import { notFound, permanentRedirect } from "next/navigation";
import { getByTag, getLatest, getTag, tagIndexable, tagLabel } from "@/lib/data";
import { Pagination, pageParam } from "@/components/site/Pagination";
import { PageTitle, StoryList } from "@/components/site/StoryList";
import { safeDecode, slugify, topicPath } from "@/lib/utils";

export const instant = false;

export async function generateStaticParams() {
  const latest = await getLatest(1);
  return [{ tag: latest[0]?.category?.slug ?? "news" }];
}

/**
 * Topic (website tag) archive: /topic/<slug>.
 *
 * SEO title/description come from Admin → Tags (else a default from the tag's
 * name). Canonical is the page's own URL (page 1 without ?page). Thin topics
 * (fewer than TAG_INDEX_MIN stories) and tags set to NoIndex get
 * "noindex, follow" so they don't count as thin/duplicate content, while their
 * links still pass on.
 */
export async function generateMetadata({ params, searchParams }: PageProps<"/topic/[tag]">): Promise<Metadata> {
  const slug = slugify(safeDecode((await params).tag));
  const page = pageParam(await searchParams);
  const [tag, data] = await Promise.all([getTag(slug), getByTag(slug, page)]);
  const name = tag?.name ?? tagLabel(slug, []);
  const suffix = page > 1 ? ` – पेज ${page}` : "";
  const meta = pageMetadata({
    title: `${tag?.seo_title || `${name} से जुड़ी ताज़ा खबरें`}${suffix}`,
    description: tag?.seo_description || (tag?.description ? truncateWords(tag.description, 160) : `${name} से जुड़ी सभी ताज़ा हिंदी खबरें, अपडेट और विश्लेषण।`),
    path: topicPath(slug) + (page > 1 ? `?page=${page}` : ""),
  });
  return tagIndexable(tag, data.total) ? meta : { ...meta, robots: { index: false, follow: true } };
}

export default async function TopicPage({ params, searchParams }: PageProps<"/topic/[tag]">) {
  const raw = safeDecode((await params).tag);
  const slug = slugify(raw);
  if (slug && slug !== raw) permanentRedirect(topicPath(slug)); // e.g. /topic/Election%202026 → /topic/election-2026
  const page = pageParam(await searchParams);
  const [tag, data] = await Promise.all([getTag(slug), getByTag(slug, page)]);
  if (data.total === 0 || page > data.pages) notFound();
  const name = tag?.name ?? tagLabel(slug, []);
  return (
    <div>
      <PageTitle title={name} subtitle={`${data.total} खबरें`} />
      {tag?.description && page === 1 && <p className="-mt-2 mb-6 max-w-3xl leading-relaxed text-muted">{tag.description}</p>}
      <StoryList items={data.items} />
      <Pagination basePath={topicPath(slug)} page={page} pages={data.pages} />
    </div>
  );
}
