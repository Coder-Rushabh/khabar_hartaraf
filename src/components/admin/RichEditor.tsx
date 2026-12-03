"use client";

import { useEditor, EditorContent, Extension, type Editor } from "@tiptap/react";
import StarterKit from "@tiptap/starter-kit";
import Image from "@tiptap/extension-image";
import Youtube from "@tiptap/extension-youtube";
import { Placeholder } from "@tiptap/extensions";
import { useEffect, useMemo, useRef, useState } from "react";
import { cn } from "@/lib/utils";
import { groupToc, tocLabel } from "@/lib/toc";
import { EMBED_LABELS, cleanEmbedUrl, embedKind, extractEmbedUrl, youtubeIdFrom } from "@/lib/embeds";
import { EmbedLink, EmbedPreview, HindiTyping, setHindiTyping } from "./editor-extensions";
import { isInternalHref, normalizeHref, type Follow } from "@/lib/link-policy";
import { MediaPicker } from "./MediaPicker";

/**
 * Adds a `follow` attribute to links, stored as data-follow="dofollow".
 * External links without it are published as NoFollow (see lib/links.ts).
 */
const LinkFollow = Extension.create({
  name: "linkFollow",
  addGlobalAttributes() {
    return [
      {
        types: ["link"],
        attributes: {
          follow: {
            default: null,
            parseHTML: (el) => (el.getAttribute("data-follow") === "dofollow" ? "dofollow" : null),
            renderHTML: (attrs) => (attrs.follow === "dofollow" ? { "data-follow": "dofollow" } : {}),
          },
        },
      },
    ];
  },
});

export function RichEditor({ name, initialHtml, toc = false }: { name: string; initialHtml: string; toc?: boolean }) {
  const [html, setHtml] = useState(initialHtml);
  // `toc`: show the live table-of-contents preview (articles only).
  const editor = useEditor({
    immediatelyRender: false,
    extensions: [
      StarterKit.configure({
        heading: { levels: [2, 3] },
        // rel/target are decided on save (lib/links.ts), not baked in here.
        link: { openOnClick: false, autolink: true, HTMLAttributes: { rel: null, target: null } },
      }),
      LinkFollow,
      Image,
      // Click-to-play embeds (no autoplay / sound), privacy-friendly domain.
      Youtube.configure({ nocookie: true, controls: true, autoplay: false, width: 640, height: 360 }),
      EmbedLink,
      HindiTyping,
      Placeholder.configure({ placeholder: "Write the story here… (Hindi, English or both)" }),
    ],
    content: initialHtml,
    editorProps: {
      // lang="hi": Hindi spell-check, line breaking and font shaping. English words
      // in between are fine: both scripts are in the site font.
      attributes: { class: "tiptap article-body px-4 py-3", lang: "hi", spellcheck: "true" },
    },
    onUpdate: ({ editor }) => setHtml(editor.getHTML()),
  });

  const scrollRef = useRef<HTMLDivElement>(null);

  return (
    <div className="flex flex-col overflow-hidden rounded-md border border-line bg-surface focus-within:border-brand">
      {editor && <Toolbar editor={editor} />}
      {editor && toc && <EditorToc editor={editor} scrollRef={scrollRef} version={html} />}
      {/* The writing area scrolls on its own, so long stories don't stretch the
          dashboard and the toolbar stays in reach. Drag the corner to resize. */}
      <div
        ref={scrollRef}
        className="editor-scroll min-h-[360px] h-[70vh] resize-y overflow-y-auto overscroll-contain"
        onClick={(e) => {
          // Clicking empty space below the text puts the cursor at the end.
          if (e.target === e.currentTarget) editor?.chain().focus("end").run();
        }}
      >
        <EditorContent editor={editor} />
      </div>
      <input type="hidden" name={name} value={html} />
    </div>
  );
}

type EditorHeading = { pos: number; level: 2 | 3; text: string };

/**
 * Live preview of the article's table of contents, built from the editor's
 * H2/H3 headings with the same numbering readers see. Click to jump there.
 */
function EditorToc({
  editor,
  scrollRef,
  version,
}: {
  editor: Editor;
  scrollRef: React.RefObject<HTMLDivElement | null>;
  version: string; // changes on every edit, so headings are re-read
}) {
  const headings = useMemo(() => {
    void version;
    const out: EditorHeading[] = [];
    editor.state.doc.descendants((node, pos) => {
      if (node.type.name !== "heading") return;
      const text = node.textContent.trim();
      if (text) out.push({ pos, level: node.attrs.level === 3 ? 3 : 2, text: tocLabel(text) });
      return false;
    });
    return out;
  }, [editor, version]);

  function jump(h: EditorHeading) {
    editor.chain().focus().setTextSelection(h.pos + 1).run();
    const el = editor.view.nodeDOM(h.pos);
    const box = scrollRef.current;
    if (!(el instanceof HTMLElement)) return;
    if (!box || box.scrollHeight <= box.clientHeight + 1) {
      // Editor box has no scrollbar (story fits): scroll the page instead.
      el.scrollIntoView({ behavior: "smooth", block: "center" });
    } else {
      box.scrollTo({
        top: box.scrollTop + el.getBoundingClientRect().top - box.getBoundingClientRect().top - 12,
        behavior: "smooth",
      });
    }
  }

  const groups = groupToc(headings);

  return (
    <details open className="group shrink-0 border-b border-line bg-page/60 text-sm">
      <summary className="flex cursor-pointer list-none items-center gap-2 px-3 py-1.5 font-semibold [&::-webkit-details-marker]:hidden">
        <span className="text-muted transition-transform group-open:rotate-90" aria-hidden>▸</span>
        Table of contents
        <span className="font-normal text-muted">
          {headings.length ? `(${headings.length}) · shown to readers above the story` : "· add H2 / H3 headings to build it"}
        </span>
      </summary>
      {headings.length > 0 && (
        <ol className="editor-scroll max-h-40 overflow-y-auto px-3 pb-2" lang="hi">
          {groups.map(({ item, children }, i) => (
            <li key={item.pos}>
              <button type="button" onClick={() => jump(item)} className="flex w-full gap-2 rounded px-1 py-0.5 text-left font-semibold hover:bg-line">
                <span className="min-w-5 shrink-0 text-brand">{i + 1}.</span>
                <span>{item.text}</span>
              </button>
              {children.length > 0 && (
                <ol className="ml-6 border-l border-line pl-2">
                  {children.map((c, j) => (
                    <li key={c.pos}>
                      <button type="button" onClick={() => jump(c)} className="flex w-full gap-2 rounded px-1 py-0.5 text-left text-muted hover:bg-line hover:text-ink">
                        <span className="shrink-0 tabular-nums">{i + 1}.{j + 1}</span>
                        <span>{c.text}</span>
                      </button>
                    </li>
                  ))}
                </ol>
              )}
            </li>
          ))}
        </ol>
      )}
    </details>
  );
}

function Btn({
  onClick,
  active,
  label,
  children,
}: {
  onClick: () => void;
  active?: boolean;
  label: string;
  children: React.ReactNode;
}) {
  return (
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
}

function Toolbar({ editor }: { editor: Editor }) {
  const [picker, setPicker] = useState(false);
  const [linkOpen, setLinkOpen] = useState(false);
  const [embedOpen, setEmbedOpen] = useState(false);

  const chain = () => editor.chain().focus();

  // Hindi typing mode lives in the editor's storage; mirror it here to render the toggle.
  const [hindi, setHindi] = useState(() => editor.storage.hindiTyping.enabled);
  useEffect(() => {
    const sync = () => setHindi(editor.storage.hindiTyping.enabled);
    editor.on("transaction", sync);
    return () => void editor.off("transaction", sync);
  }, [editor]);

  function toggleHindi() {
    setHindiTyping(editor, !hindi);
    editor.commands.focus();
  }

  return (
    <div className="z-10 flex shrink-0 flex-wrap items-center gap-1 border-b border-line bg-page px-2 py-1.5">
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
      <Btn label="Link" active={linkOpen || editor.isActive("link")} onClick={() => { setLinkOpen((o) => !o); setEmbedOpen(false); }}>🔗</Btn>
      <Btn label="Insert image from media library" onClick={() => setPicker(true)}>🖼</Btn>
      <Btn label="Embed video or social post" active={embedOpen} onClick={() => { setEmbedOpen((o) => !o); setLinkOpen(false); }}>
        <span className="font-semibold">Embed</span>
      </Btn>
      <span className="mx-1 h-5 w-px bg-line" />
      <Btn label="Hindi typing: type in English letters, get Hindi (Ctrl/⌘+Shift+H)" active={hindi} onClick={toggleHindi}>
        <span lang="hi">{hindi ? "हिंदी ✓" : "हिंदी"}</span>
      </Btn>
      <span className="mx-1 h-5 w-px bg-line" />
      <Btn label="Undo" onClick={() => chain().undo().run()}>↶</Btn>
      <Btn label="Redo" onClick={() => chain().redo().run()}>↷</Btn>
      <MediaPicker
        open={picker}
        onClose={() => setPicker(false)}
        defaultAspect={null}
        // width/height reserve the space on the site (no layout jump while the image loads)
        onPick={(m) => chain().setImage({ src: m.url, alt: m.alt || m.caption || "", title: m.caption ?? undefined, width: m.width ?? undefined, height: m.height ?? undefined }).run()}
      />
      {linkOpen && <LinkPanel editor={editor} onClose={() => setLinkOpen(false)} />}
      {embedOpen && <EmbedPanel editor={editor} onClose={() => setEmbedOpen(false)} />}
      {hindi && <HindiHelp />}
    </div>
  );
}

/** Add / edit / remove a link, with DoFollow or NoFollow for external links. */
function LinkPanel({ editor, onClose }: { editor: Editor; onClose: () => void }) {
  const current = editor.getAttributes("link") as { href?: string; follow?: string | null };
  const editing = !!current.href;
  const [url, setUrl] = useState(current.href ?? "");
  const [follow, setFollow] = useState<Follow>(current.follow === "dofollow" ? "dofollow" : "nofollow");
  const input = useRef<HTMLInputElement>(null);
  useEffect(() => input.current?.focus(), []);

  const href = normalizeHref(url);
  const external = !!href && !isInternalHref(href, typeof window !== "undefined" ? window.location.hostname : undefined);

  function apply() {
    if (!href) return remove();
    const attrs = { href, follow: external && follow === "dofollow" ? "dofollow" : null };
    const c = editor.chain().focus();
    if (editor.state.selection.empty && !editing) {
      // Nothing selected: insert the URL itself as the link text.
      c.insertContent({ type: "text", text: href, marks: [{ type: "link", attrs }] }).run();
    } else {
      c.extendMarkRange("link").setMark("link", attrs).run();
    }
    onClose();
  }

  function remove() {
    editor.chain().focus().extendMarkRange("link").unsetLink().run();
    onClose();
  }

  return (
    <div
      className="flex basis-full flex-wrap items-center gap-x-4 gap-y-2 border-t border-line pt-2 pb-1 text-sm"
      onKeyDown={(e) => {
        if (e.key === "Enter") {
          e.preventDefault();
          apply();
        } else if (e.key === "Escape") {
          e.preventDefault();
          onClose();
        }
      }}
    >
      <input
        ref={input}
        type="url"
        value={url}
        onChange={(e) => setUrl(e.target.value)}
        placeholder="https://… or /section/story"
        aria-label="Link URL"
        className="min-w-60 flex-1 rounded border border-line bg-surface px-2 py-1.5 outline-none focus:border-brand"
      />
      {external ? (
        <fieldset className="flex items-center gap-3">
          <legend className="sr-only">Link type</legend>
          {(["nofollow", "dofollow"] as const).map((f) => (
            <label key={f} className="flex cursor-pointer items-center gap-1.5">
              <input type="radio" name="link-follow" checked={follow === f} onChange={() => setFollow(f)} className="accent-brand" />
              {f === "nofollow" ? "NoFollow" : "DoFollow"}
            </label>
          ))}
        </fieldset>
      ) : (
        href && <span className="text-muted">Internal link · always DoFollow</span>
      )}
      <div className="ml-auto flex gap-2">
        {editing && (
          <button type="button" onClick={remove} className="rounded px-3 py-1.5 font-semibold text-brand hover:bg-line">
            Remove
          </button>
        )}
        <button type="button" onClick={onClose} className="rounded px-3 py-1.5 font-semibold hover:bg-line">
          Cancel
        </button>
        <button type="button" onClick={apply} className="rounded bg-brand px-3 py-1.5 font-bold text-white">
          {editing ? "Update" : "Add link"}
        </button>
      </div>
    </div>
  );
}

/** One-line cheat sheet under the toolbar while Hindi typing is on. */
function HindiHelp() {
  return (
    <details className="basis-full border-t border-line pt-1 text-xs text-muted">
      <summary className="cursor-pointer">
        <span lang="hi">हिंदी</span> typing is on: type the word in English letters, then space. <kbd>Backspace</kbd> undoes it · <kbd>.</kbd> → । · Ctrl/⌘+Shift+H for English words.
      </summary>
      <p className="mt-1 leading-relaxed" lang="hi">
        bharat → भारत · aa ा · ii/ee ी · uu/oo ू · e े · ai ै · o ो · au ौ · M ं · ~ ँ · T ट · Th ठ · D ड · Dh ढ · N ण · Sh ष · R ड़ · f फ़ · z ज़ · x/ksh क्ष · gy ज्ञ · shr श्र
        <span className="block">Long vowels decide the spelling: vikas → विकस, vikaas → विकास.</span>
      </p>
    </details>
  );
}

/**
 * Paste a link or a provider's embed code; only trusted providers (lib/embeds.ts)
 * are accepted, and only the URL is kept: pasted HTML is never inserted.
 */
function EmbedPanel({ editor, onClose }: { editor: Editor; onClose: () => void }) {
  const [raw, setRaw] = useState("");
  const input = useRef<HTMLTextAreaElement>(null);
  useEffect(() => input.current?.focus(), []);

  const url = extractEmbedUrl(raw);
  const kind = url ? embedKind(url) : null;
  const ytId = kind === "youtube" && url ? youtubeIdFrom(url) : null;
  const ok = !!kind && (kind !== "youtube" || !!ytId);

  function insert() {
    if (!url || !kind || !ok) return;
    const c = editor.chain().focus();
    if (kind === "youtube") c.setYoutubeVideo({ src: `https://www.youtube.com/watch?v=${ytId}` }).run();
    else c.insertContent([{ type: "embedLink", attrs: { url: cleanEmbedUrl(kind, url), kind } }, { type: "paragraph" }]).run();
    onClose();
  }

  return (
    <div
      className="basis-full space-y-2 border-t border-line pt-2 pb-1 text-sm"
      onKeyDown={(e) => {
        if (e.key === "Enter" && !e.shiftKey) {
          e.preventDefault();
          insert();
        } else if (e.key === "Escape") {
          e.preventDefault();
          onClose();
        }
      }}
    >
      <textarea
        ref={input}
        rows={2}
        value={raw}
        onChange={(e) => setRaw(e.target.value)}
        placeholder="Paste a link or embed code: YouTube, X (Twitter), Instagram, Facebook, Threads, Vimeo, Dailymotion"
        aria-label="Embed link or code"
        className="w-full rounded border border-line bg-surface px-2 py-1.5 font-mono text-xs outline-none focus:border-brand"
      />
      {raw.trim() && (
        <p className={ok ? "text-green-700 dark:text-green-400" : "text-red-600"} role="status">
          {ok
            ? `✓ ${EMBED_LABELS[kind!]}`
            : "Not a supported embed. Use a post or video link from YouTube, X, Instagram, Facebook, Threads, Vimeo or Dailymotion."}
        </p>
      )}
      {ok && url && <EmbedPreview kind={kind!} url={kind === "youtube" ? url : cleanEmbedUrl(kind as Exclude<typeof kind, "youtube" | null>, url)} />}
      <div className="flex justify-end gap-2">
        <button type="button" onClick={onClose} className="rounded px-3 py-1.5 font-semibold hover:bg-line">
          Cancel
        </button>
        <button type="button" onClick={insert} disabled={!ok} className="rounded bg-brand px-3 py-1.5 font-bold text-white disabled:opacity-40">
          Insert embed
        </button>
      </div>
    </div>
  );
}
