import Image from "next/image";
import { requireStaff } from "@/lib/auth";
import { ActionForm, ConfirmForm, SubmitButton, inputCls } from "@/components/admin/forms";
import { deleteVideo, saveVideo } from "../../actions";
import type { Video } from "@/lib/types";

export default async function VideosAdmin() {
  const { supabase } = await requireStaff();
  const { data } = await supabase.from("news_videos").select("*").order("sort_order").order("created_at", { ascending: false });
  const videos = (data as Video[] | null) ?? [];

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-extrabold">Videos</h1>
        <p className="mt-1 text-sm text-muted">Each video gets its own page at <code>/video/&lt;slug&gt;</code> and appears in the homepage video strip.</p>
      </div>

      <section className="rounded-lg border border-line bg-surface p-5">
        <h2 className="mb-3 font-bold">Add a video</h2>
        <ActionForm action={saveVideo} resetOnSuccess className="grid gap-3 md:grid-cols-2">
          <VideoFields />
          <div><SubmitButton className="min-h-10">Add</SubmitButton></div>
        </ActionForm>
      </section>

      <section className="grid gap-4 xl:grid-cols-2">
        {videos.map((v) => (
          <div key={v.id} data-row className="flex flex-col gap-4 rounded-lg border border-line bg-surface p-4 sm:flex-row">
            <div className="relative aspect-video w-full shrink-0 overflow-hidden rounded sm:w-44">
              <Image src={`https://i.ytimg.com/vi/${v.youtube_id}/mqdefault.jpg`} alt="" fill sizes="176px" className="object-cover" />
            </div>
            <div className="min-w-0 flex-1">
              <p className="mb-2 text-xs text-muted">URL: <code>/video/{v.slug}</code></p>
              <ActionForm action={saveVideo} className="grid gap-2">
                <input type="hidden" name="id" value={v.id} />
                <VideoFields v={v} compact />
                <div><SubmitButton variant="secondary" className="px-3 py-1.5 text-xs">Save</SubmitButton></div>
              </ActionForm>
              <div className="mt-2"><ConfirmForm action={deleteVideo} id={v.id} message={`Delete the video “${v.title}”?`} /></div>
            </div>
          </div>
        ))}
        {videos.length === 0 && <p className="rounded-lg bg-surface p-6 text-center text-muted">No videos yet.</p>}
      </section>
    </div>
  );
}

function VideoFields({ v, compact }: { v?: Video; compact?: boolean }) {
  const cls = compact ? `${inputCls} py-1.5 text-sm` : inputCls;
  return (
    <>
      <input name="title" required lang="hi" defaultValue={v?.title} placeholder="Title (Hindi)" aria-label="Title" className={cls} />
      <input name="youtube" required defaultValue={v ? `https://youtu.be/${v.youtube_id}` : ""} placeholder="YouTube link" aria-label="YouTube link" className={cls} />
      <input name="slug" defaultValue={v?.slug ?? ""} placeholder="URL slug (empty = from title)" aria-label="URL slug" className={`${cls} font-mono`} />
      <input name="show_name" lang="hi" defaultValue={v?.show_name ?? ""} placeholder="Show name (optional)" aria-label="Show name" className={cls} />
      <textarea name="description" lang="hi" rows={2} defaultValue={v?.description ?? ""} placeholder="Description (optional)" aria-label="Description" className={`${cls} md:col-span-2`} />
      <div className="flex items-center gap-4 text-sm">
        <label className="flex items-center gap-2">
          Order <input name="sort_order" type="number" defaultValue={v?.sort_order ?? 0} className={`${cls} w-20`} />
        </label>
        <label className="flex items-center gap-2">
          <input type="checkbox" name="is_published" defaultChecked={v?.is_published ?? true} className="size-4" /> Published
        </label>
      </div>
    </>
  );
}
