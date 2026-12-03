import { requireAdmin } from "@/lib/auth";
import { ActionForm, SubmitButton, inputCls, labelCls } from "@/components/admin/forms";
import { saveSettings } from "../../actions";
import type { SiteSettings } from "@/lib/types";
import { DEFAULT_COPYRIGHT, currentYearIST, formatCopyright } from "@/lib/utils";

type Field = [keyof SiteSettings, string, string?, string?];

const GROUPS: { title: string; note?: string; fields: Field[] }[] = [
  {
    title: "Site",
    fields: [
      ["site_name", "Site name (Hindi)"],
      ["tagline", "Tagline (Hindi)"],
    ],
  },
  {
    title: "Publisher & contact (trust signals)",
    note: "Shown on About / Contact / Ownership pages and in Google's Organization data. Use the same details as on your social profiles.",
    fields: [
      ["org_legal_name", "Legal / registered name", "text", "e.g. Khabar Hartaraf Media Pvt. Ltd."],
      ["org_founded", "Year started", "text", "e.g. 2026"],
      ["org_address", "Postal address"],
      ["org_phone", "Phone", "tel"],
      ["contact_email", "Contact email", "email"],
    ],
  },
  {
    title: "Grievance & registration (India)",
    note: "Indian digital news publishers may need a grievance officer and registration details on the site. Confirm current requirements with a lawyer.",
    fields: [
      ["grievance_officer", "Grievance officer name"],
      ["grievance_email", "Grievance email", "email"],
      ["registration_details", "Registration details", "text", "e.g. registration number / authority"],
    ],
  },
  {
    title: "Social profiles",
    fields: [
      ["facebook_url", "Facebook URL", "url"],
      ["instagram_url", "Instagram URL", "url"],
      ["twitter_url", "X (Twitter) URL", "url"],
      ["youtube_url", "YouTube URL", "url"],
      ["whatsapp_url", "WhatsApp channel URL", "url"],
      ["telegram_url", "Telegram URL", "url"],
    ],
  },
  {
    title: "Tracking",
    note: "Loaded only after the reader accepts cookies.",
    fields: [["ga_measurement_id", "Google Analytics 4 measurement ID", "text", "G-XXXXXXXXXX"]],
  },
];

export const metadata = { title: "Site settings" };

export default async function SettingsPage() {
  const { supabase } = await requireAdmin();
  const { data } = await supabase.from("news_site_settings").select("*").eq("id", 1).maybeSingle();
  const s = (data ?? {}) as Partial<SiteSettings>;
  const val = (k: keyof SiteSettings) => (s[k] as string | null | undefined) ?? "";
  const copyrightPreview = formatCopyright(s.copyright_text, {
    siteName: s.site_name || "खबर हरतरफ",
    founded: s.org_founded,
    year: currentYearIST(),
  });

  return (
    <div className="max-w-3xl space-y-5">
      <h1 className="text-2xl font-extrabold">Site settings</h1>
      <ActionForm action={saveSettings} className="space-y-6">
        <section className="rounded-lg border border-line bg-surface p-5">
          <label className="flex items-start gap-3">
            <input type="checkbox" name="show_breaking" defaultChecked={s.show_breaking ?? true} className="mt-1 size-4" />
            <span>
              <span className="block font-semibold">Show the breaking news strip</span>
              <span className="block text-sm text-muted">The moving ticker at the top of the homepage. Headlines are managed in Admin → Homepage.</span>
            </span>
          </label>
        </section>

        {GROUPS.map((g) => (
          <section key={g.title} className="rounded-lg border border-line bg-surface p-5">
            <h2 className="font-bold">{g.title}</h2>
            {g.note && <p className="mt-1 text-sm text-muted">{g.note}</p>}
            <div className="mt-4 grid gap-4 sm:grid-cols-2">
              {g.fields.map(([key, label, type, placeholder]) => (
                <div key={key}>
                  <label className={labelCls} htmlFor={key}>{label}</label>
                  <input id={key} name={key} type={type ?? "text"} defaultValue={val(key)} placeholder={placeholder} className={inputCls} />
                </div>
              ))}
            </div>
            {g.title === "Site" && (
              <div className="mt-4">
                <label className={labelCls} htmlFor="about">About text (Hindi, shown in the footer)</label>
                <textarea id="about" name="about" lang="hi" rows={3} defaultValue={val("about")} className={inputCls} />
              </div>
            )}
            {g.title === "Tracking" && (
              <div className="mt-4">
                <label className={labelCls} htmlFor="head_code">Other tracking code (Meta pixel, Comscore…)</label>
                <textarea id="head_code" name="head_code" rows={4} defaultValue={val("head_code")} className={`${inputCls} font-mono text-xs`} placeholder="<script>…</script>" />
              </div>
            )}
          </section>
        ))}

        <section className="rounded-lg border border-line bg-surface p-5">
          <h2 className="font-bold">Footer copyright</h2>
          <p className="mt-1 text-sm text-muted">
            Shown at the bottom of every page. Placeholders: <code>{"{year}"}</code> current year,{" "}
            <code>{"{years}"}</code> “Year started”–current year, <code>{"{site_name}"}</code> site name. Leave empty for the default.
          </p>
          <div className="mt-4">
            <label className={labelCls} htmlFor="copyright_text">Copyright text</label>
            <textarea
              id="copyright_text"
              name="copyright_text"
              lang="hi"
              rows={2}
              maxLength={500}
              defaultValue={val("copyright_text")}
              placeholder={DEFAULT_COPYRIGHT}
              className={inputCls}
            />
            <p className="mt-1 text-xs text-muted">
              Currently shown: <span className="font-medium text-ink">{copyrightPreview}</span>
            </p>
          </div>
        </section>

        <section className="rounded-lg border border-line bg-surface p-5">
          <h2 className="font-bold">robots.txt</h2>
          <label className="mt-3 flex items-start gap-3">
            <input type="checkbox" name="robots_block_all" defaultChecked={s.robots_block_all ?? false} className="mt-1 size-4" />
            <span>
              <span className="block font-semibold text-red-600">Block all search engines</span>
              <span className="block text-sm text-muted">Only for a staging / not-yet-launched site. Untick at launch!</span>
            </span>
          </label>
          <div className="mt-4">
            <label className={labelCls} htmlFor="robots_extra">Extra paths to block (one per line)</label>
            <textarea id="robots_extra" name="robots_extra" rows={3} defaultValue={val("robots_extra")} className={`${inputCls} font-mono text-sm`} placeholder={"/private-page\n/old-section"} />
            <p className="mt-1 text-xs text-muted">/admin, /search and /api are always blocked. Preview: <a href="/robots.txt" target="_blank" className="text-brand underline">/robots.txt</a></p>
          </div>
        </section>

        <SubmitButton className="min-h-11">Save settings</SubmitButton>
      </ActionForm>
    </div>
  );
}
