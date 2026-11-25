import type { Metadata } from "next";
import { getVideos } from "@/lib/data";

export const metadata: Metadata = { title: "वीडियो", alternates: { canonical: "/videos" } };

export default async function VideosPage() {
  const videos = await getVideos(48);
  return (
    <div>
      <h1 className="mb-6 text-3xl font-extrabold">वीडियो</h1>
      {videos.length === 0 ? (
        <p className="rounded-lg bg-surface p-8 text-center text-muted">अभी कोई वीडियो नहीं है।</p>
      ) : (
        <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
          {videos.map((v) => (
            <div key={v.id} id={v.id} className="scroll-mt-16 overflow-hidden rounded-lg bg-surface shadow-sm">
              <div className="aspect-video">
                <iframe
                  src={`https://www.youtube-nocookie.com/embed/${v.youtube_id}`}
                  title={v.title}
                  loading="lazy"
                  allow="accelerometer; encrypted-media; gyroscope; picture-in-picture"
                  allowFullScreen
                  className="size-full"
                />
              </div>
              <div className="p-3">
                {v.show_name && <p className="text-xs font-bold text-brand">{v.show_name}</p>}
                <p className="font-semibold leading-snug">{v.title}</p>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
