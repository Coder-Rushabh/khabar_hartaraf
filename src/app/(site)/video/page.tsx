import type { Metadata } from "next";
import { pageMetadata } from "@/lib/seo";
import Image from "next/image";
import Link from "next/link";
import { getVideos } from "@/lib/data";
import { PlayIcon } from "@/components/site/icons";
import { PageTitle } from "@/components/site/StoryList";
import { videoPath } from "@/lib/utils";

export const metadata: Metadata = pageMetadata({
  title: "वीडियो",
  description: "खबर हरतरफ के ताज़ा न्यूज़ वीडियो – देश, दुनिया, राजनीति, खेल और मनोरंजन की खबरें देखें।",
  path: "/video",
});

export default async function VideosPage() {
  const videos = await getVideos(60);
  return (
    <div>
      <PageTitle title="वीडियो" />
      {videos.length === 0 ? (
        <p className="rounded-lg bg-surface p-8 text-center text-muted">अभी कोई वीडियो नहीं है।</p>
      ) : (
        <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
          {videos.map((v) => (
            <Link key={v.id} href={videoPath(v.slug)} className="group block">
              <div className="relative aspect-video overflow-hidden rounded-lg bg-line">
                <Image src={`https://i.ytimg.com/vi/${v.youtube_id}/hqdefault.jpg`} alt={v.title} fill sizes="(min-width:1024px) 25vw, 100vw" className="object-cover transition group-hover:scale-105" />
                <span className="absolute inset-0 grid place-items-center bg-black/20">
                  <span className="grid size-12 place-items-center rounded-full bg-brand text-white"><PlayIcon width={22} height={22} /></span>
                </span>
              </div>
              {v.show_name && <p className="mt-2 text-xs font-bold text-brand">{v.show_name}</p>}
              <p className="font-semibold leading-snug group-hover:text-brand">{v.title}</p>
            </Link>
          ))}
        </div>
      )}
    </div>
  );
}
