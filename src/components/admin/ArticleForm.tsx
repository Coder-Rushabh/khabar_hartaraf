"use client";

import { useActionState, useEffect, useRef, useState } from "react";
import { saveArticle } from "@/app/admin/actions";
import type { Article, Category, MediaItem, Role } from "@/lib/types";
import { SLUG_RE, articlePath, slugify } from "@/lib/utils";
import { FormMessage, SubmitButton, inputCls, labelCls } from "./forms";
import { ShortcutHint } from "@/components/ui/CommandPalette";
import { RichEditor } from "./RichEditor";
import { hindiFieldKeyDown } from "./editor-extensions";
import { MediaPicker } from "./MediaPicker";
import { SeoPreview } from "./SeoPreview";
import { TagInput, type TagOption } from "./TagInput";

/**
 * The publish-time field is always Indian Standard Time, whatever timezone the
 * editor's computer (or the server) is set to. IST has no daylight saving, so
 * it is a fixed UTC+05:30.
 */
const IST_OFFSET_MS = 330 * 60_000;

function toIstInput(iso: string | null | undefined) {
  if (!iso) return "";
  // Shift to IST, then read the UTC fields = IST wall-clock time.
  return new Date(new Date(iso).getTime() + IST_OFFSET_MS).toISOString().slice(0, 16);
}

function fromIstInput(value: string) {
  return value ? new Date(`${value}:00+05:30`).toISOString() : "";
}

const hint = "mt-1 text-xs text-muted";
const card = "space-y-4 rounded-lg border border-line bg-surface p-4";

export function ArticleForm({
  article,
  categories,
  allTags,
  savedNotice,
  role,
  idempotencyKey,
}: {
  article?: Article | null;
  categories: Category[];
  /** Existing website tags, for suggestions. */
  allTags: TagOption[];
  savedNotice?: boolean;
  role: Role;
  /** New stories only: makes a retried "Save" return the story already created. */
  idempotencyKey?: string;
}) {
  const form = useRef<HTMLFormElement>(null);
  // Ctrl+S / ⌘S saves, like any editor (instead of the browser's "Save page").
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && (e.key === "s" || e.key === "S")) {
        e.preventDefault();
        form.current?.requestSubmit();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);
  const [state, formAction] = useActionState(saveArticle, savedNotice ? { ok: true, message: "Story saved ✓" } : null);
  const [title, setTitle] = useState(article?.title ?? "");
  const [slug, setSlug] = useState(article?.slug ?? "");
  const [slugTouched, setSlugTouched] = useState(Boolean(article));
  const [cover, setCover] = useState(article?.cover_image_url ?? "");
  const [caption, setCaption] = useState(article?.image_caption ?? "");
  const [credit, setCredit] = useState(article?.image_credit ?? "");
  const [ogImage, setOgImage] = useState(article?.og_image_url ?? "");
  const [seoTitle, setSeoTitle] = useState(article?.seo_title ?? "");
  const [seoDesc, setSeoDesc] = useState(article?.seo_description ?? "");
  const [picker, setPicker] = useState<null | "cover" | "og">(null);
  const isReporter = role === "reporter";
  const [excerpt, setExcerpt] = useState(article?.excerpt ?? "");
  const [categoryId, setCategoryId] = useState(article?.category_id ?? "");
  // IST wall-clock time (same on server and browser, so no hydration mismatch).
  const [publishedLocal, setPublishedLocal] = useState(() => toIstInput(article?.published_at));

  const tops = categories.filter((c) => !c.parent_id);
  const isPublished = article?.status === "published";
  const slugOk = slug === "" || SLUG_RE.test(slug);
  // URL is /<slug>/<number>; the number is permanent, so only a slug edit changes the address.
  const addressChanging = isPublished && slug !== article!.slug;
  const articleNo = article?.article_no ?? null;

  function onPicked(m: MediaItem) {
    if (picker === "og") return setOgImage(m.url);
    setCover(m.url);
    if (!caption && (m.caption || m.alt)) setCaption(m.caption || m.alt || "");
    if (!credit && m.credit) setCredit(m.credit);
  }

  return (
    <form ref={form} action={formAction} className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_360px]">
      <input type="hidden" name="id" value={article?.id ?? ""} />
      {idempotencyKey && <input type="hidden" name="idempotency_key" value={idempotencyKey} />}
      <input type="hidden" name="published_at" value={fromIstInput(publishedLocal)} />

      {/* Main column */}
      <div className="min-w-0 space-y-5">
        <div>
          <label className={labelCls} htmlFor="title">Headline (Hindi) *</label>
          <textarea
            id="title"
            name="title"
            required
            rows={2}
            lang="hi"
            onKeyDown={hindiFieldKeyDown}
            value={title}
            onChange={(e) => {
              setTitle(e.target.value);
              if (!slugTouched) setSlug(slugify(e.target.value));
            }}
            className={`${inputCls} text-xl font-bold`}
            placeholder="खबर का शीर्षक लिखें"
          />
          <p className={hint}>{title.length} characters · 60–70 works best on Google</p>
        </div>

        <div>
          <label className={labelCls} htmlFor="slug">URL slug (English)</label>
          <div className="flex items-center gap-1">
            <span className="whitespace-nowrap text-sm text-muted">/</span>
            <input
              id="slug"
              name="slug"
              value={slug}
              onChange={(e) => {
                setSlug(e.target.value.toLowerCase().replace(/\s+/g, "-"));
                setSlugTouched(true);
              }}
              onBlur={() => setSlug((s) => slugify(s))}
              className={`${inputCls} font-mono text-sm`}
              placeholder="short-english-headline"
              aria-invalid={!slugOk}
            />
            <span className="whitespace-nowrap font-mono text-sm text-muted" title="Permanent story number, given when first published">
              /{articleNo ?? "№"}
            </span>
            <button
              type="button"
              onClick={() => {
                setSlug(slugify(title));
                setSlugTouched(false);
              }}
              className="min-h-10 whitespace-nowrap rounded-md border border-line px-3 text-xs font-semibold hover:border-brand"
            >
              From headline
            </button>
          </div>
          <p className={hint}>
            Short English words joined by hyphens, e.g. <code>delhi-weather-update</code>. Hindi is transliterated automatically — shorten it if you can.
            {" "}Address: <code>/{slug || "…"}/{articleNo ?? "№"}</code>
            {articleNo ? " — the number never changes." : " — the number is given automatically when the story is first published."}
          </p>
          {!slugOk && <p className="mt-1 text-xs font-semibold text-red-600">Only lowercase English letters, numbers and single hyphens.</p>}
          {addressChanging && (
            <p className="mt-2 rounded-md bg-amber-500/10 p-2 text-xs font-semibold text-amber-700 dark:text-amber-300">
              This story is already published. Changing its address is discouraged — if you save, the old address will permanently
              redirect (301) to the new one.
            </p>
          )}
        </div>

        <div>
          <label className={labelCls} htmlFor="excerpt">Summary line (Hindi)</label>
          <textarea id="excerpt" name="excerpt" rows={2} lang="hi" onKeyDown={hindiFieldKeyDown} value={excerpt} onChange={(e) => setExcerpt(e.target.value)} className={inputCls} placeholder="खबर का सार एक-दो लाइन में" />
          <p className={hint}>Shown under the headline and in search/social previews.</p>
        </div>

        <div>
          <span className={labelCls}>Story</span>
          <RichEditor name="content" initialHtml={article?.content ?? ""} toc />
          <p className={hint}>Toolbar: headings, lists, quotes, links, images, YouTube videos and social posts (＃ — paste an X, Instagram, Facebook or Threads post link; it shows as the real post on the site).</p>
        </div>

        <details className="rounded-md border border-line bg-surface p-4" open={Boolean(article?.seo_title || article?.canonical_url || article?.og_image_url)}>
          <summary className="cursor-pointer font-semibold">SEO &amp; social sharing</summary>
          <div className="mt-4 space-y-4">
            <SeoPreview
              title={seoTitle || title}
              description={seoDesc || excerpt}
              url={`/${slug || "…"}/${articleNo ?? "№"}`}
              image={ogImage || cover}
            />
            <div>
              <label className={labelCls} htmlFor="seo_title">SEO title</label>
              <input id="seo_title" name="seo_title" lang="hi" onKeyDown={hindiFieldKeyDown} value={seoTitle} onChange={(e) => setSeoTitle(e.target.value)} className={inputCls} />
              <p className={hint}>Empty = headline. Aim for 50–60 characters with the main keyword near the start.</p>
            </div>
            <div>
              <label className={labelCls} htmlFor="seo_description">Meta description</label>
              <textarea id="seo_description" name="seo_description" lang="hi" onKeyDown={hindiFieldKeyDown} rows={2} value={seoDesc} onChange={(e) => setSeoDesc(e.target.value)} className={inputCls} />
              <p className={hint}>Empty = summary line. Aim for 140–160 characters.</p>
            </div>
            <div>
              <label className={labelCls} htmlFor="canonical_url">Canonical URL</label>
              <input id="canonical_url" name="canonical_url" type="url" defaultValue={article?.canonical_url ?? ""} className={inputCls} placeholder="Empty = this story's own address (recommended)" />
              <p className={hint}>Only set this if the story was first published elsewhere and you are republishing it.</p>
            </div>
            <div>
              <span className={labelCls}>Social share image</span>
              <div className="flex flex-wrap items-center gap-2">
                <input name="og_image_url" aria-label="Social share image URL" value={ogImage} onChange={(e) => setOgImage(e.target.value)} className={`${inputCls} flex-1 text-xs`} placeholder="Empty = main image" />
                <button type="button" onClick={() => setPicker("og")} className="min-h-10 rounded-md border border-line px-3 text-sm font-semibold hover:border-brand">Choose…</button>
              </div>
              <p className={hint}>Shown on WhatsApp, Facebook and X. Best at 1200×630 or larger.</p>
            </div>
          </div>
        </details>
      </div>

      {/* Side column */}
      <aside className="space-y-5">
        <div className={card}>
          <div>
            <label className={labelCls} htmlFor="status">Status</label>
            <select id="status" name="status" defaultValue={article?.status ?? "draft"} className={inputCls}>
              <option value="draft">Draft</option>
              <option value="review">In review (send to an editor)</option>
              {!isReporter && (
                <>
                  <option value="scheduled">Scheduled</option>
                  <option value="published">Published</option>
                  <option value="unpublished">Unpublished (take down)</option>
                </>
              )}
            </select>
            {isReporter && <p className={hint}>As a reporter you can save drafts and submit for review; an editor publishes.</p>}
          </div>
          <div>
            <label className={labelCls} htmlFor="published_local">Publish time (IST)</label>
            <input id="published_local" type="datetime-local" value={publishedLocal} onChange={(e) => setPublishedLocal(e.target.value)} className={inputCls} />
            <p className={hint}>Indian Standard Time (UTC+05:30). Empty = now. A future time schedules the story to go live automatically.</p>
          </div>
          {!isReporter && !isPublished && (
            <label className="flex items-start gap-2 text-sm">
              <input type="checkbox" name="dates_checked" className="mt-1" />
              <span>
                Dates checked
                <span className={`block ${hint}`}>
                  Publishing is stopped when the story says “आज”/“कल” or a day name doesn’t match its date. Tick this only if
                  you’ve checked and they are right (e.g. inside a quote).
                </span>
              </span>
            </label>
          )}
          <FormMessage state={state} />
          <SubmitButton className="min-h-11 w-full gap-2">
            Save <ShortcutHint keys={["mod", "S"]} className="opacity-80 [&_kbd]:border-white/40 [&_kbd]:bg-transparent [&_kbd]:text-white" />
          </SubmitButton>
          {isPublished && !isReporter && (
            <a href={articlePath(article!)} target="_blank" className="block text-center text-sm font-semibold text-brand hover:underline">
              View on site ↗
            </a>
          )}
        </div>

        <div className={card}>
          <div>
            <label className={labelCls} htmlFor="category_id">Category</label>
            <select id="category_id" name="category_id" value={categoryId} onChange={(e) => setCategoryId(e.target.value)} className={inputCls}>
              <option value="">— Choose —</option>
              {tops.map((t) => {
                const subs = categories.filter((c) => c.parent_id === t.id);
                return subs.length ? (
                  <optgroup key={t.id} label={t.name}>
                    <option value={t.id}>{t.name} (whole section)</option>
                    {subs.map((s) => (
                      <option key={s.id} value={s.id}>{s.name}</option>
                    ))}
                  </optgroup>
                ) : (
                  <option key={t.id} value={t.id}>{t.name}</option>
                );
              })}
            </select>
          </div>
          <div>
            <label className={labelCls} htmlFor="tags">Website tags</label>
            <TagInput
              allTags={allTags}
              defaultValue={(article?.tags ?? []).map((slug) => allTags.find((t) => t.slug === slug) ?? { slug, name: slug.replace(/-/g, " ") })}
            />
            <p className={hint}>
              Topics, people, places or subjects this story is about — they link related stories and each has a page like
              /topic/narendra-modi. Pick existing tags where you can. Press Enter to add.
            </p>
          </div>
          <div>
            <label className={labelCls} htmlFor="social_hashtags">Social media hashtags</label>
            <input
              id="social_hashtags"
              name="social_hashtags"
              defaultValue={(article?.social_hashtags ?? []).map((h) => `#${h}`).join(" ")}
              className={inputCls}
              placeholder="#NarendraModi #MaharashtraNews #BreakingNews"
            />
            <p className={hint}>
              Only added to share captions (WhatsApp, X, Telegram). Not shown on the website and separate from website tags.
            </p>
          </div>
          <div>
            <label className={labelCls} htmlFor="author_name">Byline</label>
            <input id="author_name" name="author_name" lang="hi" onKeyDown={hindiFieldKeyDown} defaultValue={article?.author_name ?? ""} className={inputCls} placeholder="Empty = your name" />
          </div>
          <fieldset className="space-y-2" disabled={isReporter}>
            <legend className={labelCls}>Placement {isReporter && <span className="font-normal text-muted">(editors only)</span>}</legend>
            {(
              [
                ["is_lead", "Lead story (the one big story at the top)", article?.is_lead],
                ["is_featured", "Top story (secondary stories under the lead)", article?.is_featured],
                ["is_breaking", "Breaking news strip (first 24 hours)", article?.is_breaking],
                ["is_special", "Special section", article?.is_special],
                ["is_pinned", "Pin to the top of its category page", article?.is_pinned],
              ] as const
            ).map(([name, label, checked]) => (
              <label key={name} className="flex min-h-8 items-center gap-2 text-sm">
                <input type="checkbox" name={name} defaultChecked={Boolean(checked)} className="size-4 accent-[var(--brand)]" />
                {label}
              </label>
            ))}
            <p className={hint}>Only one story can be the lead — choosing a new one replaces the old.</p>
          </fieldset>
          {/* Shown once the compliance migration has added the column (select * then returns it). */}
          {article && "ai_assisted" in article && (
            <fieldset className="space-y-1" disabled={isReporter}>
              <legend className={labelCls}>AI disclosure {isReporter && <span className="font-normal text-muted">(editors only)</span>}</legend>
              <input type="hidden" name="ai_assisted_field" value="1" />
              <label className="flex min-h-8 items-center gap-2 text-sm">
                <input type="checkbox" name="ai_assisted" defaultChecked={Boolean(article.ai_assisted)} className="size-4 accent-[var(--brand)]" />
                Written with AI help — show readers the &ldquo;AI की मदद से तैयार&rdquo; label
              </label>
              <p className={hint}>News Desk stories are ticked automatically. Untick only if a person has rewritten the story.</p>
            </fieldset>
          )}
        </div>

        <div className="space-y-3 rounded-lg border border-line bg-surface p-4">
          <span className={labelCls}>Main image</span>
          {cover ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={cover} alt="" className="aspect-video w-full rounded-md object-cover" />
          ) : (
            <div className="grid aspect-video place-items-center rounded-md border border-dashed border-line text-sm text-muted">No image</div>
          )}
          <div className="flex gap-2">
            <button type="button" onClick={() => setPicker("cover")} className="min-h-10 flex-1 rounded-md border border-line px-3 text-sm font-semibold hover:border-brand">
              {cover ? "Change image" : "Choose / upload image"}
            </button>
            {cover && (
              <button type="button" onClick={() => setCover("")} className="min-h-10 rounded-md border border-line px-3 text-sm hover:border-brand">Remove</button>
            )}
          </div>
          <input name="cover_image_url" aria-label="Main image URL" value={cover} onChange={(e) => setCover(e.target.value)} className={`${inputCls} text-xs`} placeholder="…or paste an image URL" />
          <input name="image_caption" aria-label="Image caption" lang="hi" onKeyDown={hindiFieldKeyDown} value={caption} onChange={(e) => setCaption(e.target.value)} className={`${inputCls} text-sm`} placeholder="Caption (Hindi) — also used as alt text" />
          <input name="image_credit" aria-label="Photo credit" value={credit} onChange={(e) => setCredit(e.target.value)} className={`${inputCls} text-sm`} placeholder="Photo credit, e.g. PTI" />
          <p className={hint}>Use at least 1200px wide so Google Discover can show it large.</p>
        </div>
      </aside>
      <MediaPicker open={picker !== null} onClose={() => setPicker(null)} onPick={onPicked} defaultAspect={picker === "og" ? 1200 / 630 : 16 / 9} />
    </form>
  );
}
