"use client";

import { useEditor, EditorContent, type Editor } from "@tiptap/react";
import StarterKit from "@tiptap/starter-kit";
import Image from "@tiptap/extension-image";
import Youtube from "@tiptap/extension-youtube";
import { Placeholder } from "@tiptap/extensions";
import { useState } from "react";
import { cn } from "@/lib/utils";
import { MediaPicker } from "./MediaPicker";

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
      // Click-to-play embeds (no autoplay / sound), privacy-friendly domain.
      Youtube.configure({ nocookie: true, controls: true, autoplay: false, width: 640, height: 360 }),
      Placeholder.configure({ placeholder: "Write the story here…" }),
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
  const [picker, setPicker] = useState(false);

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

  function setLink() {
    const prev = editor.getAttributes("link").href as string | undefined;
    const url = prompt("Link URL", prev ?? "https://");
    if (url === null) return;
    if (url === "") chain().unsetLink().run();
    else chain().extendMarkRange("link").setLink({ href: url }).run();
  }

  function embedYoutube() {
    const url = prompt("YouTube video link");
    if (!url) return;
    if (!chain().setYoutubeVideo({ src: url }).run()) alert("That doesn't look like a YouTube link.");
  }

  function embedTweet() {
    const url = prompt("Tweet / X post link (https://x.com/…/status/…)");
    if (!url) return;
    if (!/^https:\/\/(x|twitter)\.com\/[^/]+\/status\/\d+/.test(url)) return alert("That doesn't look like a tweet link.");
    // Stored as a plain link on its own line; the article page turns it into an embedded tweet.
    chain().insertContent(`<p><a href="${url}">${url}</a></p>`).run();
  }

  return (
    <div className="sticky top-0 z-10 flex flex-wrap items-center gap-1 border-b border-line bg-page px-2 py-1.5">
      <Btn label="Bold" active={editor.isActive("bold")} onClick={() => chain().toggleBold().run()}>B</Btn>
      <Btn label="Italic" active={editor.isActive("italic")} onClick={() => chain().toggleItalic().run()}><i>I</i></Btn>
      <Btn label="Underline" active={editor.isActive("underline")} onClick={() => chain().toggleUnderline().run()}><u>U</u></Btn>
      <span className="mx-1 h-5 w-px bg-line" />
      <Btn label="Heading 2" active={editor.isActive("heading", { level: 2 })} onClick={() => chain().toggleHeading({ level: 2 }).run()}>H2</Btn>
      <Btn label="Heading 3" active={editor.isActive("heading", { level: 3 })} onClick={() => chain().toggleHeading({ level: 3 }).run()}>H3</Btn>
      <Btn label="Bullet list" active={editor.isActive("bulletList")} onClick={() => chain().toggleBulletList().run()}>•</Btn>
      <Btn label="Numbered list" active={editor.isActive("orderedList")} onClick={() => chain().toggleOrderedList().run()}>1.</Btn>
      <Btn label="Quote" active={editor.isActive("blockquote")} onClick={() => chain().toggleBlockquote().run()}>❝</Btn>
      <Btn label="Divider" onClick={() => chain().setHorizontalRule().run()}>―</Btn>
      <span className="mx-1 h-5 w-px bg-line" />
      <Btn label="Link" active={editor.isActive("link")} onClick={setLink}>🔗</Btn>
      <Btn label="Insert image from media library" onClick={() => setPicker(true)}>🖼</Btn>
      <Btn label="Embed YouTube video" onClick={embedYoutube}>▶</Btn>
      <Btn label="Embed tweet / X post" onClick={embedTweet}>𝕏</Btn>
      <span className="mx-1 h-5 w-px bg-line" />
      <Btn label="Undo" onClick={() => chain().undo().run()}>↶</Btn>
      <Btn label="Redo" onClick={() => chain().redo().run()}>↷</Btn>
      <MediaPicker
        open={picker}
        onClose={() => setPicker(false)}
        defaultAspect={null}
        onPick={(m) => chain().setImage({ src: m.url, alt: m.alt ?? "", title: m.caption ?? undefined }).run()}
      />
    </div>
  );
}
