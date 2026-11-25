"use client";

import { useEditor, EditorContent, type Editor } from "@tiptap/react";
import StarterKit from "@tiptap/starter-kit";
import Image from "@tiptap/extension-image";
import { Placeholder } from "@tiptap/extensions";
import { useRef, useState } from "react";
import { cn } from "@/lib/utils";
import { uploadImage } from "./upload";

export function RichEditor({ name, initialHtml }: { name: string; initialHtml: string }) {
  const [html, setHtml] = useState(initialHtml);
  const editor = useEditor({
    immediatelyRender: false,
    extensions: [
      StarterKit.configure({
        heading: { levels: [2, 3] },
        link: { openOnClick: false, autolink: true },
      }),
      Image,
      Placeholder.configure({ placeholder: "यहाँ खबर लिखें…" }),
    ],
    content: initialHtml,
    editorProps: {
      attributes: { class: "tiptap article-body px-4 py-3" },
    },
    onUpdate: ({ editor }) => setHtml(editor.getHTML()),
  });

  return (
    <div className="overflow-hidden rounded-md border border-line bg-surface focus-within:border-brand">
      {editor && <Toolbar editor={editor} />}
      <EditorContent editor={editor} />
      <input type="hidden" name={name} value={html} />
    </div>
  );
}

function Toolbar({ editor }: { editor: Editor }) {
  const fileRef = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);

  const Btn = ({
    onClick,
    active,
    label,
    children,
  }: {
    onClick: () => void;
    active?: boolean;
    label: string;
    children: React.ReactNode;
  }) => (
    <button
      type="button"
      title={label}
      aria-label={label}
      onMouseDown={(e) => e.preventDefault()}
      onClick={onClick}
      className={cn(
        "min-w-8 rounded px-2 py-1 text-sm font-bold transition hover:bg-line",
        active && "bg-brand text-white hover:bg-brand",
      )}
    >
      {children}
    </button>
  );

  const chain = () => editor.chain().focus();

  async function onPickImage(file: File | undefined) {
    if (!file) return;
    setBusy(true);
    try {
      const src = await uploadImage(file);
      chain().setImage({ src, alt: "" }).run();
    } catch (e) {
      alert((e as Error).message);
    } finally {
      setBusy(false);
      if (fileRef.current) fileRef.current.value = "";
    }
  }

  function setLink() {
    const prev = editor.getAttributes("link").href as string | undefined;
    const url = prompt("लिंक URL", prev ?? "https://");
    if (url === null) return;
    if (url === "") chain().unsetLink().run();
    else chain().extendMarkRange("link").setLink({ href: url }).run();
  }

  function embedYoutube() {
    const url = prompt("YouTube वीडियो लिंक");
    const id = url?.match(/(?:v=|youtu\.be\/|shorts\/|embed\/)([\w-]{11})/)?.[1];
    if (!id) return;
    chain()
      .insertContent(`<p><a href="https://www.youtube.com/watch?v=${id}">▶ वीडियो देखें</a></p>`)
      .run();
  }

  return (
    <div className="sticky top-0 z-10 flex flex-wrap items-center gap-1 border-b border-line bg-page px-2 py-1.5">
      <Btn label="बोल्ड" active={editor.isActive("bold")} onClick={() => chain().toggleBold().run()}>B</Btn>
      <Btn label="इटैलिक" active={editor.isActive("italic")} onClick={() => chain().toggleItalic().run()}><i>I</i></Btn>
      <Btn label="अंडरलाइन" active={editor.isActive("underline")} onClick={() => chain().toggleUnderline().run()}><u>U</u></Btn>
      <span className="mx-1 h-5 w-px bg-line" />
      <Btn label="हेडिंग 2" active={editor.isActive("heading", { level: 2 })} onClick={() => chain().toggleHeading({ level: 2 }).run()}>H2</Btn>
      <Btn label="हेडिंग 3" active={editor.isActive("heading", { level: 3 })} onClick={() => chain().toggleHeading({ level: 3 }).run()}>H3</Btn>
      <Btn label="बुलेट लिस्ट" active={editor.isActive("bulletList")} onClick={() => chain().toggleBulletList().run()}>•</Btn>
      <Btn label="नंबर लिस्ट" active={editor.isActive("orderedList")} onClick={() => chain().toggleOrderedList().run()}>1.</Btn>
      <Btn label="उद्धरण" active={editor.isActive("blockquote")} onClick={() => chain().toggleBlockquote().run()}>❝</Btn>
      <Btn label="लाइन" onClick={() => chain().setHorizontalRule().run()}>―</Btn>
      <span className="mx-1 h-5 w-px bg-line" />
      <Btn label="लिंक" active={editor.isActive("link")} onClick={setLink}>🔗</Btn>
      <Btn label="इमेज" onClick={() => fileRef.current?.click()}>{busy ? "…" : "🖼"}</Btn>
      <Btn label="YouTube लिंक" onClick={embedYoutube}>▶</Btn>
      <span className="mx-1 h-5 w-px bg-line" />
      <Btn label="Undo" onClick={() => chain().undo().run()}>↶</Btn>
      <Btn label="Redo" onClick={() => chain().redo().run()}>↷</Btn>
      <input ref={fileRef} type="file" accept="image/*" hidden onChange={(e) => onPickImage(e.target.files?.[0])} />
    </div>
  );
}
