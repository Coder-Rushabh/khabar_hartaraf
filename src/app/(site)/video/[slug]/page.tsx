import type { Metadata } from "next";
import { OG_BASE, truncateWords } from "@/lib/seo";
import Image from "next/image";
import Link from "next/link";
import { notFound } from "next/navigation";
import { getVideoBySlug, getVideos } from "@/lib/data";
import { ShareBar } from "@/components/site/ClientBits";
import { SectionHeader } from "@/components/site/Cards";
import { SITE_URL } from "@/lib/supabase/env";
import { safeDecode, videoPath } from "@/lib/utils";

export const instant = false;

export async function generateStaticParams() {
  const videos = await getVideos(20);
  return videos.length ? videos.map((v) => ({ slug: v.slug })) : [{ slug: "placeholder" }];
}

export async function generateMetadata({ params }: PageProps<"/video/[slug]">): Promise<Metadata> {
  const v = await getVideoBySlug(safeDecode((await params).slug));
  if (!v) return { title: "वीडियो नहीं मिला" };
  const description = truncateWords(v.description || v.title, 160);
  return {
    title: v.title,
    description,
    alternates: { canonical: videoPath(v.slug) },
    openGraph: {
      type: "video.other",
      locale: OG_BASE.locale,
      siteName: OG_BASE.siteName,
      url: videoPath(v.slug),
      title: v.title,
      description,
      images: [`https://i.ytimg.com/vi/${v.youtube_id}/hqdefault.jpg`],
    },
  };
}

export default async function VideoPage({ params }: PageProps<"/video/[slug]">) {
  const video = await getVideoBySlug(safeDecode((await params).slug));
  if (!video) notFound();
  const more = (await getVideos(9)).filter((v) => v.id !== video.id).slice(0, 8);

  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "VideoObject",
    name: video.title,
    description: video.description ?? video.title,
    thumbnailUrl: [`https://i.ytimg.com/vi/${video.youtube_id}/hqdefault.jpg`],
    uploadDate: video.created_at,
    embedUrl: `https://www.youtube-nocookie.com/embed/${video.youtube_id}`,
    url: `${SITE_URL}${videoPath(video.slug)}`,
  };

  return (
    <div className="grid gap-8 lg:grid-cols-[minmax(0,1fr)_340px]">
      <article className="min-w-0">
        <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd).replace(/</g, "\\u003c") }} />
        <div className="-mx-4 aspect-video overflow-hidden bg-black sm:mx-0 sm:rounded-lg">
          {/* Click-to-play only: no autoplay, no sound until the reader chooses */}
          <iframe
            src={`https://www.youtube-nocookie.com/embed/${video.youtube_id}`}
            title={video.title}
            allow="accelerometer; encrypted-media; gyroscope; picture-in-picture"
            allowFullScreen
            className="size-full"
          />
        </div>
        {video.show_name && <p className="mt-4 text-sm font-bold text-brand">{video.show_name}</p>}
        <h1 className="mt-1 text-2xl font-extrabold leading-snug sm:text-3xl">{video.title}</h1>
        {video.description && <p className="mt-3 leading-relaxed text-muted">{video.description}</p>}
        <div className="mt-4">
          <ShareBar title={video.title} path={videoPath(video.slug)} />
        </div>
      </article>
      <aside>
        <SectionHeader title="और वीडियो" href="/video" />
        <ul className="space-y-4">
          {more.map((v) => (
            <li key={v.id}>
              <Link href={videoPath(v.slug)} className="group flex gap-3">
                <span className="relative aspect-video w-36 shrink-0 overflow-hidden rounded bg-line">
                  <Image src={`https://i.ytimg.com/vi/${v.youtube_id}/mqdefault.jpg`} alt="" fill sizes="144px" className="object-cover" />
                </span>
                <span className="line-clamp-3 text-sm font-semibold leading-snug group-hover:text-brand">{v.title}</span>
              </Link>
            </li>
          ))}
        </ul>
      </aside>
    </div>
  );
}
