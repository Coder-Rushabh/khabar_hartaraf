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
      <h1 className="text-2xl font-extrabold">वीडियो (टॉप शोज़)</h1>

      <section className="rounded-lg border border-line bg-surface p-5">
        <h2 className="mb-3 font-bold">नया वीडियो</h2>
        <ActionForm action={saveVideo} resetOnSuccess className="grid gap-3 md:grid-cols-2">
          <VideoFields />
          <div><SubmitButton>जोड़ें</SubmitButton></div>
        </ActionForm>
      </section>

      <section className="grid gap-4 lg:grid-cols-2">
        {videos.map((v) => (
          <div key={v.id} className="flex gap-4 rounded-lg border border-line bg-surface p-4">
            <div className="relative aspect-video w-40 shrink-0 overflow-hidden rounded">
              <Image src={`https://i.ytimg.com/vi/${v.youtube_id}/mqdefault.jpg`} alt="" fill sizes="160px" className="object-cover" />
            </div>
            <div className="min-w-0 flex-1">
              <ActionForm action={saveVideo} className="grid gap-2">
                <input type="hidden" name="id" value={v.id} />
                <VideoFields v={v} compact />
                <div className="flex items-center gap-2">
                  <SubmitButton variant="secondary" className="px-3 py-1.5 text-xs">सेव</SubmitButton>
                </div>
              </ActionForm>
              <div className="mt-2"><ConfirmForm action={deleteVideo} id={v.id} /></div>
            </div>
          </div>
        ))}
      </section>
    </div>
  );
}

function VideoFields({ v, compact }: { v?: Video; compact?: boolean }) {
  const cls = compact ? `${inputCls} py-1.5 text-sm` : inputCls;
  return (
    <>
      <input name="title" required defaultValue={v?.title} placeholder="वीडियो का शीर्षक" className={cls} />
      <input name="youtube" required defaultValue={v ? `https://youtu.be/${v.youtube_id}` : ""} placeholder="YouTube लिंक" className={cls} />
      <input name="show_name" defaultValue={v?.show_name ?? ""} placeholder="शो का नाम (वैकल्पिक)" className={cls} />
      <div className="flex items-center gap-4 text-sm">
        <input name="sort_order" type="number" defaultValue={v?.sort_order ?? 0} className={`${cls} w-24`} aria-label="क्रम" />
        <label className="flex items-center gap-2">
          <input type="checkbox" name="is_published" defaultChecked={v?.is_published ?? true} className="size-4" /> प्रकाशित
        </label>
      </div>
    </>
  );
}
