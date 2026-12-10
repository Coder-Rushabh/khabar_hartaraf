import { requireStaff } from "@/lib/auth";
import { ActionForm, ConfirmForm, SubmitButton, inputCls, labelCls } from "@/components/admin/forms";
import { MediaLibraryUpload } from "./MediaLibraryUpload";
import { AvifBulk, AvifItem } from "./AvifTools";
import { deleteMedia, saveAvifSettings, saveMediaMeta } from "../../actions";
import { AVIF_WIDTHS, getAvifSettings } from "@/lib/avif";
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
  const [{ data }, avif, all, variantsRes] = await Promise.all([
    req,
    getAvifSettings(supabase),
    supabase.from("news_media").select("id,url").limit(5000),
    supabase.from("news_image_variants").select("url,source_bytes,avif_bytes,quality,effort").limit(5000),
  ]);
  const items = (data as MediaItem[] | null) ?? [];

  // AVIF status: which images have copies made with the current settings.
  type Variant = { url: string; source_bytes: number | null; avif_bytes: number | null; quality: number; effort: number };
  const variantsReady = !variantsRes.error;
  const variants = new Map(((variantsRes.data as Variant[] | null) ?? []).map((v) => [v.url, v]));
  const isCurrent = (v: Variant | undefined) => !!v && v.quality === avif.quality && v.effort === avif.effort;
  const library = (all.data as { id: string; url: string }[] | null) ?? [];
  const convertible = library.filter((m) => !/\.(avif|gif|svg)(\?|$)/i.test(m.url));
  const pending = convertible.filter((m) => !isCurrent(variants.get(m.url))).map((m) => m.id);
  const savedBytes = [...variants.values()].reduce((n, v) => n + Math.max(0, (v.source_bytes ?? 0) - (v.avif_bytes ?? 0)), 0);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-extrabold">Media library</h1>
        <p className="mt-1 text-sm text-muted">Upload once, reuse anywhere. Images are cropped, resized and saved as WebP, then copied to AVIF. Alt text is required.</p>
      </div>

      <section className="rounded-lg border border-line bg-surface p-5">
        <MediaLibraryUpload />
      </section>

      <section className="space-y-4 rounded-lg border border-line bg-surface p-5" aria-labelledby="avif-title">
        <div>
          <h2 id="avif-title" className="text-lg font-extrabold">AVIF image converter</h2>
          <p className="mt-1 text-sm text-muted">
            Makes AVIF copies of each image at {AVIF_WIDTHS.join(", ")} px wide (never larger than the original, same aspect ratio and
            file name). Browsers that support AVIF get the smaller copy; others get the original, which is also kept for social shares and
            Google Discover. Featured images, thumbnails, homepage cards and images inside stories use the copies automatically.
            {savedBytes > 0 && <> Saved so far: <b>{Math.round(savedBytes / 1024 / 1024 * 10) / 10} MB</b>.</>}
          </p>
        </div>
        {!variantsReady ? (
          <p className="rounded-md bg-amber-500/10 px-3 py-2 text-sm font-semibold text-amber-700">
            Run the database update <code>supabase/migrations/20261207000000_avif_and_tags.sql</code> to switch on the AVIF converter.
          </p>
        ) : (
          <div className="grid gap-6 lg:grid-cols-2">
            {profile.role === "admin" ? (
              <ActionForm action={saveAvifSettings} className="space-y-3">
                <label className="flex min-h-8 items-center gap-2 text-sm font-semibold">
                  <input type="checkbox" name="avif_enabled" defaultChecked={avif.enabled} className="size-4 accent-[var(--brand)]" />
                  Convert new uploads automatically
                </label>
                <div className="grid gap-3 sm:grid-cols-2">
                  <div>
                    <label className={labelCls} htmlFor="avif_quality">Quality (30–90)</label>
                    <input id="avif_quality" name="avif_quality" type="number" min={30} max={90} step={1} required defaultValue={avif.quality} className={inputCls} />
                    <p className="mt-1 text-xs text-muted">55 ≈ JPEG 85. Higher = sharper but larger.</p>
                  </div>
                  <div>
                    <label className={labelCls} htmlFor="avif_effort">Compression effort (0–9)</label>
                    <input id="avif_effort" name="avif_effort" type="number" min={0} max={9} step={1} required defaultValue={avif.effort} className={inputCls} />
                    <p className="mt-1 text-xs text-muted">Higher = smaller files, slower conversion. 4 is a good balance.</p>
                  </div>
                </div>
                <SubmitButton variant="secondary">Save AVIF settings</SubmitButton>
              </ActionForm>
            ) : (
              <p className="text-sm text-muted">
                Automatic conversion is <b>{avif.enabled ? "on" : "off"}</b> · quality {avif.quality} · effort {avif.effort}. An admin can change these.
              </p>
            )}
            <AvifBulk pending={pending} total={convertible.length} />
          </div>
        )}
      </section>

      <form className="flex gap-2">
        <input name="q" aria-label="Search images" defaultValue={q} placeholder="Search by alt text, caption, credit or file name…" className={`${inputCls} max-w-md`} />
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
              {variantsReady && !/\.(avif|gif|svg)(\?|$)/i.test(m.url) && (
                <AvifItem id={m.id} variant={variants.get(m.url) ?? null} current={isCurrent(variants.get(m.url))} />
              )}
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
