import { requireAdmin } from "@/lib/auth";
import { ActionForm, SubmitButton, inputCls } from "@/components/admin/forms";
import { saveAdSlot } from "../../actions";
import type { AdSlotRow } from "@/lib/types";

export const metadata = { title: "Ad slots" };

export default async function AdsPage() {
  const { supabase } = await requireAdmin();
  const { data } = await supabase.from("news_ad_slots").select("*").order("key");
  const slots = (data as AdSlotRow[] | null) ?? [];

  return (
    <div className="max-w-4xl space-y-5">
      <div>
        <h1 className="text-2xl font-extrabold">Ad slots</h1>
        <p className="mt-1 text-sm text-muted">
          Each slot keeps a fixed size on the page so nothing jumps when ads load. Paste the ad code (e.g. Google AdSense unit),
          tick Active and save. Ads load only after the reader accepts cookies.
        </p>
      </div>
      {slots.map((s) => (
        <section key={s.key} className="rounded-lg border border-line bg-surface p-5">
          <div className="mb-3 flex flex-wrap items-baseline justify-between gap-2">
            <h2 className="font-bold">{s.name}</h2>
            <span className="text-xs text-muted">
              <code>{s.key}</code> · {s.size_hint} · {s.is_active && s.code ? <b className="text-green-600">Live</b> : "Placeholder"}
            </span>
          </div>
          <ActionForm action={saveAdSlot} className="space-y-2">
            <input type="hidden" name="key" value={s.key} />
            <textarea name="code" rows={4} defaultValue={s.code ?? ""} placeholder="<script async src=…></script><ins class=“adsbygoogle” …></ins>" aria-label={`Ad code for ${s.name}`} className={`${inputCls} font-mono text-xs`} />
            <div className="flex items-center gap-4">
              <label className="flex items-center gap-2 text-sm"><input type="checkbox" name="is_active" defaultChecked={s.is_active} className="size-4" /> Active</label>
              <SubmitButton variant="secondary">Save</SubmitButton>
            </div>
          </ActionForm>
        </section>
      ))}
    </div>
  );
}
