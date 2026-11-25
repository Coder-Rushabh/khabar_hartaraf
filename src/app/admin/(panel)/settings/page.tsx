import { requireAdmin } from "@/lib/auth";
import { ActionForm, SubmitButton, inputCls, labelCls } from "@/components/admin/forms";
import { saveSettings } from "../../actions";
import type { SiteSettings } from "@/lib/types";

const FIELDS: Array<[keyof SiteSettings, string, string?]> = [
  ["site_name", "साइट का नाम"],
  ["tagline", "टैगलाइन"],
  ["contact_email", "संपर्क ईमेल", "email"],
  ["facebook_url", "Facebook URL", "url"],
  ["instagram_url", "Instagram URL", "url"],
  ["twitter_url", "X (Twitter) URL", "url"],
  ["youtube_url", "YouTube URL", "url"],
  ["whatsapp_url", "WhatsApp चैनल URL", "url"],
  ["telegram_url", "Telegram URL", "url"],
];

export default async function SettingsPage() {
  const { supabase } = await requireAdmin();
  const { data } = await supabase.from("news_site_settings").select("*").eq("id", 1).maybeSingle();
  const s = (data ?? {}) as Partial<SiteSettings>;

  return (
    <div className="max-w-3xl space-y-5">
      <h1 className="text-2xl font-extrabold">साइट सेटिंग्स</h1>
      <ActionForm action={saveSettings} className="space-y-4 rounded-lg border border-line bg-surface p-5">
        <div className="grid gap-4 sm:grid-cols-2">
          {FIELDS.map(([key, label, type]) => (
            <div key={key}>
              <label className={labelCls} htmlFor={key}>{label}</label>
              <input id={key} name={key} type={type ?? "text"} defaultValue={s[key] ?? ""} className={inputCls} />
            </div>
          ))}
        </div>
        <div>
          <label className={labelCls} htmlFor="about">हमारे बारे में (फ़ुटर में दिखेगा)</label>
          <textarea id="about" name="about" rows={4} defaultValue={s.about ?? ""} className={inputCls} />
        </div>
        <SubmitButton>सेव करें</SubmitButton>
      </ActionForm>
    </div>
  );
}
