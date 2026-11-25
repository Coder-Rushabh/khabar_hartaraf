"use client";

import { useActionState, useEffect, useState } from "react";
import { saveArticle } from "@/app/admin/actions";
import type { Article, Category } from "@/lib/types";
import { UNCATEGORIZED, slugify } from "@/lib/utils";
import { FormMessage, SubmitButton, inputCls, labelCls } from "./forms";
import { RichEditor } from "./RichEditor";
import { uploadImage } from "./upload";

function toLocalInput(iso: string | null | undefined) {
  if (!iso) return "";
  const d = new Date(iso);
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

export function ArticleForm({
  article,
  categories,
  savedNotice,
}: {
  article?: Article | null;
  categories: Category[];
  savedNotice?: boolean;
}) {
  const [state, formAction] = useActionState(
    saveArticle,
    savedNotice ? { ok: true, message: "खबर सेव हो गई ✓" } : null,
  );
  const [title, setTitle] = useState(article?.title ?? "");
  const [slug, setSlug] = useState(article?.slug ?? "");
  const [slugTouched, setSlugTouched] = useState(Boolean(article));
  const [cover, setCover] = useState(article?.cover_image_url ?? "");
  const [uploading, setUploading] = useState(false);
  const [uploadError, setUploadError] = useState("");
  // Converted to the browser's timezone after mount (server TZ may differ).
  const [publishedLocal, setPublishedLocal] = useState("");
  useEffect(() => setPublishedLocal(toLocalInput(article?.published_at)), [article?.published_at]);
  const [excerpt, setExcerpt] = useState(article?.excerpt ?? "");
  const [categoryId, setCategoryId] = useState(article?.category_id ?? "");
  const slugOf = (id: string | null | undefined) =>
    categories.find((c) => c.id === id)?.slug ?? UNCATEGORIZED;

  async function onCover(file: File | undefined) {
    if (!file) return;
    setUploading(true);
    setUploadError("");
    try {
      setCover(await uploadImage(file));
    } catch (e) {
      setUploadError((e as Error).message);
    } finally {
      setUploading(false);
    }
  }

  return (
    <form action={formAction} className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_340px]">
      <input type="hidden" name="id" value={article?.id ?? ""} />
      <input
        type="hidden"
        name="published_at"
        value={publishedLocal ? new Date(publishedLocal).toISOString() : ""}
      />

      {/* Main column */}
      <div className="min-w-0 space-y-5">
        <div>
          <label className={labelCls} htmlFor="title">शीर्षक (Headline) *</label>
          <textarea
            id="title"
            name="title"
            required
            rows={2}
            value={title}
            onChange={(e) => {
              setTitle(e.target.value);
              if (!slugTouched) setSlug(slugify(e.target.value));
            }}
            className={`${inputCls} text-xl font-bold`}
            placeholder="खबर का शीर्षक लिखें"
          />
          <p className="mt-1 text-xs text-muted">{title.length} अक्षर · Google के लिए 60–70 अक्षर अच्छे रहते हैं</p>
        </div>

        <div>
          <label className={labelCls} htmlFor="slug">URL स्लग</label>
          <div className="flex items-center gap-2">
            <span className="whitespace-nowrap text-sm text-muted">/{slugOf(categoryId)}/</span>
            <input
              id="slug"
              name="slug"
              value={slug}
              onChange={(e) => {
                setSlug(e.target.value);
                setSlugTouched(true);
              }}
              className={inputCls}
              placeholder="english-slug-recommended"
            />
          </div>
          <p className="mt-1 text-xs text-muted">सुझाव: SEO के लिए अंग्रेज़ी स्लग बेहतर है, जैसे <code>delhi-weather-update</code></p>
        </div>

        <div>
          <label className={labelCls} htmlFor="excerpt">सारांश (Excerpt)</label>
          <textarea
            id="excerpt"
            name="excerpt"
            rows={2}
            value={excerpt}
            onChange={(e) => setExcerpt(e.target.value)}
            className={inputCls}
            placeholder="2 लाइन में खबर का सार"
          />
        </div>

        <div>
          <span className={labelCls}>खबर</span>
          <RichEditor name="content" initialHtml={article?.content ?? ""} />
        </div>

        <details className="rounded-md border border-line bg-surface p-4">
          <summary className="cursor-pointer font-semibold">SEO सेटिंग्स (वैकल्पिक)</summary>
          <div className="mt-4 space-y-4">
            <div>
              <label className={labelCls} htmlFor="seo_title">SEO टाइटल</label>
              <input id="seo_title" name="seo_title" defaultValue={article?.seo_title ?? ""} className={inputCls} />
            </div>
            <div>
              <label className={labelCls} htmlFor="seo_description">मेटा डिस्क्रिप्शन</label>
              <textarea id="seo_description" name="seo_description" rows={2} defaultValue={article?.seo_description ?? ""} className={inputCls} />
            </div>
          </div>
        </details>
      </div>

      {/* Side column */}
      <aside className="space-y-5">
        <div className="space-y-4 rounded-lg border border-line bg-surface p-4">
          <div>
            <label className={labelCls} htmlFor="status">स्थिति</label>
            <select id="status" name="status" defaultValue={article?.status ?? "draft"} className={inputCls}>
              <option value="draft">ड्राफ़्ट</option>
              <option value="published">प्रकाशित</option>
            </select>
          </div>
          <div>
            <label className={labelCls} htmlFor="published_local">प्रकाशन समय</label>
            <input
              id="published_local"
              type="datetime-local"
              value={publishedLocal}
              onChange={(e) => setPublishedLocal(e.target.value)}
              className={inputCls}
            />
            <p className="mt-1 text-xs text-muted">खाली छोड़ें = अभी। भविष्य का समय = शेड्यूल।</p>
          </div>
          <FormMessage state={state} />
          <SubmitButton className="w-full py-2.5">सेव करें</SubmitButton>
          {article?.status === "published" && (
            <a href={`/${slugOf(article.category_id)}/${article.slug}`} target="_blank" className="block text-center text-sm font-semibold text-brand hover:underline">
              साइट पर देखें ↗
            </a>
          )}
        </div>

        <div className="space-y-4 rounded-lg border border-line bg-surface p-4">
          <div>
            <label className={labelCls} htmlFor="category_id">श्रेणी</label>
            <select id="category_id" name="category_id" value={categoryId} onChange={(e) => setCategoryId(e.target.value)} className={inputCls}>
              <option value="">— चुनें —</option>
              {categories.map((c) => (
                <option key={c.id} value={c.id}>{c.name}</option>
              ))}
            </select>
          </div>
          <div>
            <label className={labelCls} htmlFor="tags">टैग (कॉमा से अलग)</label>
            <input id="tags" name="tags" defaultValue={article?.tags.join(", ") ?? ""} className={inputCls} placeholder="क्रिकेट, IPL, विराट कोहली" />
          </div>
          <div>
            <label className={labelCls} htmlFor="author_name">लेखक का नाम</label>
            <input id="author_name" name="author_name" defaultValue={article?.author_name ?? ""} className={inputCls} placeholder="खाली = आपका नाम" />
          </div>
          <fieldset className="space-y-2">
            <legend className={labelCls}>होमपेज पर दिखाएँ</legend>
            {[
              ["is_featured", "टॉप स्टोरी (Featured)", article?.is_featured],
              ["is_breaking", "ब्रेकिंग न्यूज़ टिकर", article?.is_breaking],
              ["is_special", "स्पेशल सेक्शन", article?.is_special],
            ].map(([name, label, checked]) => (
              <label key={name as string} className="flex items-center gap-2 text-sm">
                <input type="checkbox" name={name as string} defaultChecked={Boolean(checked)} className="size-4 accent-[var(--brand)]" />
                {label}
              </label>
            ))}
          </fieldset>
        </div>

        <div className="space-y-3 rounded-lg border border-line bg-surface p-4">
          <span className={labelCls}>मुख्य इमेज</span>
          {cover ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={cover} alt="" className="aspect-video w-full rounded-md object-cover" />
          ) : (
            <div className="grid aspect-video place-items-center rounded-md border border-dashed border-line text-sm text-muted">
              कोई इमेज नहीं
            </div>
          )}
          <label className="block cursor-pointer rounded-md border border-line px-3 py-2 text-center text-sm font-semibold hover:border-brand">
            {uploading ? "अपलोड हो रहा है…" : "इमेज अपलोड करें"}
            <input type="file" accept="image/*" hidden onChange={(e) => onCover(e.target.files?.[0])} />
          </label>
          {uploadError && <p className="text-xs text-red-600">{uploadError}</p>}
          <input
            name="cover_image_url"
            value={cover}
            onChange={(e) => setCover(e.target.value)}
            className={`${inputCls} text-xs`}
            placeholder="या इमेज URL पेस्ट करें"
          />
          <input name="image_credit" defaultValue={article?.image_credit ?? ""} className={`${inputCls} text-sm`} placeholder="फ़ोटो क्रेडिट, जैसे: PTI" />
        </div>
      </aside>
    </form>
  );
}
