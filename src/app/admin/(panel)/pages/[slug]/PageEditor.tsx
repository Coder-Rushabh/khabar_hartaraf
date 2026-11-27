"use client";

import { useActionState } from "react";
import { RichEditor } from "@/components/admin/RichEditor";
import { FormMessage, SubmitButton, inputCls, labelCls } from "@/components/admin/forms";
import { savePage } from "../../../actions";

type Initial = { slug: string; title: string; body: string; seo_description: string; is_published: boolean };

export function PageEditor({ initial, isNew, savedNotice }: { initial: Initial; isNew: boolean; savedNotice?: boolean }) {
  const [state, action] = useActionState(savePage, savedNotice ? { ok: true, message: "Page saved ✓" } : null);
  return (
    <form action={action} className="space-y-4 rounded-lg border border-line bg-surface p-5">
      <input type="hidden" name="original_slug" value={initial.slug} />
      <div className="grid gap-4 sm:grid-cols-2">
        <div>
          <label className={labelCls} htmlFor="title">Title (Hindi)</label>
          <input id="title" name="title" lang="hi" required defaultValue={initial.title} className={inputCls} />
        </div>
        <div>
          <label className={labelCls} htmlFor="slug">Address</label>
          {isNew ? (
            <input id="slug" name="slug" placeholder="e.g. election-results-2026" className={`${inputCls} font-mono`} />
          ) : (
            <p className="flex min-h-10 items-center font-mono text-sm text-muted">/{initial.slug} (fixed)</p>
          )}
        </div>
      </div>
      <div>
        <span className={labelCls}>Content</span>
        <RichEditor name="body" initialHtml={initial.body} />
      </div>
      <div>
        <label className={labelCls} htmlFor="seo_description">Meta description</label>
        <textarea id="seo_description" name="seo_description" lang="hi" rows={2} defaultValue={initial.seo_description} className={inputCls} />
      </div>
      <label className="flex items-center gap-2 text-sm">
        <input type="checkbox" name="is_published" defaultChecked={initial.is_published} className="size-4" /> Published (visible on the site)
      </label>
      <FormMessage state={state} />
      <SubmitButton className="min-h-11">Save page</SubmitButton>
    </form>
  );
}
