import { requireStaff } from "@/lib/auth";
import { ActionForm, ConfirmForm, SubmitButton, inputCls } from "@/components/admin/forms";
import { MediaLibraryUpload } from "./MediaLibraryUpload";
import { deleteMedia, saveMediaMeta } from "../../actions";
import type { MediaItem } from "@/lib/types";
import { adminDate } from "@/lib/utils";

export const metadata = { title: "Media library" };

export default async function MediaPage(props: PageProps<"/admin/media">) {
  const { supabase, profile } = await requireStaff();
  const sp = await props.searchParams;
  const q = (Array.isArray(sp.q) ? sp.q[0] : sp.q)?.trim() ?? "";
  let req = supabase.from("news_media").select("*").order("created_at", { ascending: false }).limit(60);
  const term = q.replace(/[%_,()]/g, " ");
  if (term) req = req.or(`alt.ilike.%${term}%,caption.ilike.%${term}%,file_name.ilike.%${term}%,credit.ilike.%${term}%`);
  const { data } = await req;
  const items = (data as MediaItem[] | null) ?? [];

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-extrabold">Media library</h1>
        <p className="mt-1 text-sm text-muted">Upload once, reuse anywhere. Images are cropped, resized and saved as WebP. Alt text is required.</p>
      </div>

      <section className="rounded-lg border border-line bg-surface p-5">
        <MediaLibraryUpload />
      </section>

      <form className="flex gap-2">
        <input name="q" defaultValue={q} placeholder="Search by alt text, caption, credit or file name…" className={`${inputCls} max-w-md`} />
        <button className="min-h-10 rounded-md border border-line bg-surface px-4 font-semibold hover:border-brand">Search</button>
      </form>

      <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
        {items.map((m) => (
          <li key={m.id} className="overflow-hidden rounded-lg border border-line bg-surface">
            <a href={m.url} target="_blank" rel="noreferrer">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={m.url} alt={m.alt ?? ""} loading="lazy" className="aspect-video w-full object-cover" />
            </a>
            <div className="space-y-2 p-3">
              <p className="text-xs text-muted">
                {m.width}×{m.height} · {m.bytes ? `${Math.round(m.bytes / 1024)} KB` : ""} · {adminDate(m.created_at)}
                {m.width && m.width < 1200 && <span className="ml-1 font-semibold text-amber-600">· under 1200px</span>}
              </p>
              <ActionForm action={saveMediaMeta} className="space-y-2">
                <input type="hidden" name="id" value={m.id} />
                <input name="alt" lang="hi" defaultValue={m.alt ?? ""} placeholder="Alt text" aria-label="Alt text" className={`${inputCls} py-1.5 text-sm`} />
                <input name="caption" lang="hi" defaultValue={m.caption ?? ""} placeholder="Caption" aria-label="Caption" className={`${inputCls} py-1.5 text-sm`} />
                <input name="credit" defaultValue={m.credit ?? ""} placeholder="Credit" aria-label="Credit" className={`${inputCls} py-1.5 text-sm`} />
                <div className="flex items-center justify-between gap-2">
                  <SubmitButton variant="secondary" className="px-3 py-1.5 text-xs">Save</SubmitButton>
                  <CopyUrl url={m.url} />
                </div>
              </ActionForm>
              {profile.role !== "reporter" && (
                <ConfirmForm action={deleteMedia} id={m.id} message="Delete this image? Stories that use it will show a broken image." />
              )}
            </div>
          </li>
        ))}
        {items.length === 0 && <li className="col-span-full rounded-lg bg-surface p-8 text-center text-muted">No images {q ? "match your search" : "yet"}.</li>}
      </ul>
    </div>
  );
}

function CopyUrl({ url }: { url: string }) {
  return (
    <a href={url} target="_blank" rel="noreferrer" className="text-xs font-semibold text-brand hover:underline">
      Open ↗
    </a>
  );
}
