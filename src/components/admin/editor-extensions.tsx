"use client";

import { Extension, Node, type Editor, NodeViewWrapper, ReactNodeViewRenderer, type NodeViewProps } from "@tiptap/react";
import { Plugin, PluginKey } from "@tiptap/pm/state";
import type { EditorView } from "@tiptap/pm/view";
import { EMBED_LABELS, embedFrame, embedKind, type LinkEmbedKind } from "@/lib/embeds";
import { toHindi } from "@/lib/hindi";

// ---------------------------------------------------------------- Hindi typing

type HindiState = {
  /** Letters typed in Hindi mode since the last word break: only these get converted. */
  run: { from: number; to: number } | null;
  /** The last conversion, so Backspace right after it can undo it. */
  last: { from: number; to: number; latin: string } | null;
};
const EMPTY: HindiState = { run: null, last: null };
const hindiKey = new PluginKey<HindiState>("hindiTyping");

/** The word before `pos` if it was typed in Hindi mode (not English text already there). */
function typedWordBefore(view: EditorView, pos: number) {
  const run = hindiKey.getState(view.state)?.run;
  const word = wordBefore(view, pos);
  return word && run && run.to === pos && pos - word.length >= run.from ? word : null;
}

/** Characters that end a word and trigger conversion. */
const DELIMITER = /^[\s.,!?;:'")\]}’”-]$/;
/** What may sit right before a convertible word (so URLs, emails, #tags are left alone). */
const OPENER = /[\s("'[{‘“-]/;
const DEVANAGARI = /[ऀ-ॿ]/;

export const HINDI_TYPING_PREF = "kh-hindi-typing";

declare module "@tiptap/react" {
  interface Storage {
    hindiTyping: { enabled: boolean };
  }
}

/** The Latin word right before `pos`, if it may be converted. */
function wordBefore(view: EditorView, pos: number) {
  const $pos = view.state.doc.resolve(pos);
  if ($pos.marks().some((m) => m.type.name === "link" || m.type.name === "code")) return null;
  if ($pos.parent.type.spec.code) return null;
  const before = $pos.parent.textBetween(0, $pos.parentOffset, undefined, "￼");
  const word = before.match(/[A-Za-z~]+$/)?.[0];
  if (!word) return null;
  const prev = before[before.length - word.length - 1];
  if (prev !== undefined && !OPENER.test(prev)) return null;
  return word;
}

/**
 * "हिंदी" mode: type Hindi phonetically in English letters; each word turns
 * into Devanagari when you finish it (space, punctuation or Enter). Backspace
 * straight after a conversion brings back what you typed. English words can be
 * typed by switching the mode off (toolbar or Ctrl/⌘+Shift+H).
 */
export const HindiTyping = Extension.create({
  name: "hindiTyping",
  priority: 1000, // its Enter runs before the paragraph split

  addStorage() {
    return { enabled: false };
  },

  onCreate() {
    // Remember the choice per browser.
    this.storage.enabled = localStorage.getItem(HINDI_TYPING_PREF) === "1";
  },

  addKeyboardShortcuts() {
    const convertBeforeCursor = () => {
      const { view, state } = this.editor;
      if (!this.storage.enabled || !state.selection.empty) return false;
      const pos = state.selection.from;
      const word = typedWordBefore(view, pos);
      if (!word) return false;
      view.dispatch(state.tr.insertText(toHindi(word), pos - word.length, pos).setMeta(hindiKey, EMPTY));
      return false; // let Enter continue
    };
    return {
      Enter: convertBeforeCursor,
      "Mod-Shift-h": () => {
        setHindiTyping(this.editor, !this.storage.enabled);
        return true;
      },
    };
  },

  addProseMirrorPlugins() {
    const storage = this.storage;
    return [
      new Plugin<HindiState>({
        key: hindiKey,
        state: {
          init: () => EMPTY,
          apply(tr, value) {
            const meta = tr.getMeta(hindiKey);
            if (meta !== undefined) return meta as HindiState;
            return tr.docChanged || tr.selectionSet ? EMPTY : value;
          },
        },
        props: {
          handleTextInput(view, from, to, text) {
            if (!storage.enabled) return false;
            if (/^[A-Za-z~]$/.test(text)) {
              // Track the letters typed in Hindi mode (extends the run when contiguous).
              const run = hindiKey.getState(view.state)?.run;
              const next = run && run.to === from && from === to ? { from: run.from, to: to + 1 } : { from, to: from + 1 };
              view.dispatch(view.state.tr.insertText(text, from, to).setMeta(hindiKey, { run: next, last: null }));
              return true;
            }
            if (!DELIMITER.test(text)) return false;
            const word = from === to ? typedWordBefore(view, from) : null;
            // Full stop after Hindi text is the danda: भारत। (3.5 and URLs keep their dot)
            const prevChar = view.state.doc.textBetween(Math.max(0, from - 1), from);
            const delimiter = text === "." && (word || DEVANAGARI.test(prevChar)) ? "।" : text;
            if (!word) {
              if (delimiter === text) return false;
              view.dispatch(view.state.tr.insertText(delimiter, from, to));
              return true;
            }
            const start = from - word.length;
            const deva = toHindi(word);
            const tr = view.state.tr.insertText(deva + delimiter, start, to);
            tr.setMeta(hindiKey, { run: null, last: { from: start, to: start + deva.length + delimiter.length, latin: word } });
            view.dispatch(tr);
            return true;
          },
          handleKeyDown(view, event) {
            if (event.key !== "Backspace") return false;
            const { run, last } = hindiKey.getState(view.state) ?? EMPTY;
            const sel = view.state.selection;
            if (!sel.empty) return false;
            if (last && sel.from === last.to) {
              // Undo the conversion; the word is again a typed run, ready to fix and convert.
              const to = last.from + last.latin.length;
              view.dispatch(view.state.tr.insertText(last.latin, last.from, last.to).setMeta(hindiKey, { run: { from: last.from, to }, last: null }));
              return true;
            }
            if (run && sel.from === run.to && run.to > run.from) {
              // Fixing a typo mid-word keeps it convertible.
              const next = run.to - 1 > run.from ? { from: run.from, to: run.to - 1 } : null;
              view.dispatch(view.state.tr.delete(run.to - 1, run.to).setMeta(hindiKey, { run: next, last: null }));
              return true;
            }
            return false;
          },
        },
      }),
    ];
  },
});

/** Turn Hindi typing on/off; the toolbar re-renders on the transaction this sends. */
export function setHindiTyping(editor: Editor, on: boolean) {
  editor.storage.hindiTyping.enabled = on;
  localStorage.setItem(HINDI_TYPING_PREF, on ? "1" : "0");
  editor.view.dispatch(editor.state.tr.setMeta("hindiTyping", on));
}

// ---------------------------------------------------------------- embeds

/**
 * A social post / video from a trusted provider (not YouTube, which has its own
 * node). Stored as <p data-embed="kind"><a href="url">url</a></p>; the article
 * page turns it into the real embed. In the editor it shows a live preview.
 */
export const EmbedLink = Node.create({
  name: "embedLink",
  group: "block",
  atom: true,
  draggable: true,
  selectable: true,

  addAttributes() {
    return { url: { default: "" }, kind: { default: "x" } };
  },

  parseHTML() {
    const fromParagraph = (el: HTMLElement) => {
      const a = el.querySelector("a");
      const url = a?.getAttribute("href") ?? "";
      // Only a paragraph that is nothing but the link (older stories stored them this way too).
      if (!a || el.textContent?.trim() !== a.textContent?.trim()) return false;
      const kind = embedKind(url);
      return kind && kind !== "youtube" ? { url, kind } : false;
    };
    return [
      { tag: "p[data-embed]", getAttrs: fromParagraph },
      { tag: "p", priority: 51, getAttrs: fromParagraph },
    ];
  },

  renderHTML({ node }) {
    return ["p", { "data-embed": node.attrs.kind }, ["a", { href: node.attrs.url }, node.attrs.url]];
  },

  addNodeView() {
    return ReactNodeViewRenderer(EmbedLinkView);
  },
});

function EmbedLinkView({ node, deleteNode, selected }: NodeViewProps) {
  const { url, kind } = node.attrs as { url: string; kind: LinkEmbedKind };
  return (
    <NodeViewWrapper className="my-4" data-drag-handle contentEditable={false}>
      <EmbedPreview kind={kind} url={url} selected={selected} onRemove={deleteNode} />
    </NodeViewWrapper>
  );
}

/** Live preview card: provider label, link, the provider's own player/post. */
export function EmbedPreview({
  kind,
  url,
  selected,
  onRemove,
}: {
  kind: LinkEmbedKind | "youtube";
  url: string;
  selected?: boolean;
  onRemove?: () => void;
}) {
  const frame = embedFrame(kind, url);
  return (
    <div className={`not-prose overflow-hidden rounded-md border bg-page ${selected ? "border-brand ring-2 ring-brand/30" : "border-line"}`}>
      <div className="flex items-center gap-2 border-b border-line px-3 py-1.5 text-xs">
        <span className="rounded bg-ink px-1.5 py-0.5 font-bold text-surface">Embed</span>
        <span className="font-semibold">{EMBED_LABELS[kind]}</span>
        <a href={url} target="_blank" rel="noopener noreferrer" className="min-w-0 flex-1 truncate text-muted hover:underline">{url}</a>
        {onRemove && (
          <button type="button" onClick={onRemove} className="rounded px-2 py-0.5 font-semibold text-brand hover:bg-line">
            Remove
          </button>
        )}
      </div>
      {frame ? (
        <div className="flex justify-center bg-surface p-2">
          <iframe
            src={frame.src}
            title={`${EMBED_LABELS[kind]} preview`}
            loading="lazy"
            allow="encrypted-media; picture-in-picture; fullscreen"
            className="w-full max-w-[540px] rounded border-0"
            style={frame.height ? { height: frame.height } : { aspectRatio: frame.vertical ? "9 / 16" : "16 / 9", maxHeight: "70vh" }}
          />
        </div>
      ) : (
        <p className="p-3 text-sm text-muted">Preview isn&apos;t available for this link, but it will still show as an embed on the site.</p>
      )}
    </div>
  );
}

/**
 * Hindi typing for plain text fields (headline, summary, SEO, caption). Follows
 * the same on/off switch as the story editor (the toolbar's "हिंदी" button).
 * Usage: <input onKeyDown={hindiFieldKeyDown} … />
 */
const fieldRuns = new WeakMap<HTMLElement, { from: number; to: number }>();

export function hindiFieldKeyDown(e: React.KeyboardEvent<HTMLInputElement | HTMLTextAreaElement>) {
  if (e.ctrlKey || e.metaKey || e.altKey || e.nativeEvent.isComposing) return;
  const el = e.currentTarget;
  if (localStorage.getItem(HINDI_TYPING_PREF) !== "1") return void fieldRuns.delete(el);
  const key = e.key === "Enter" ? "\n" : e.key;
  const pos = el.selectionStart ?? 0;
  const run = fieldRuns.get(el);
  // Track letters typed in Hindi mode: only these words get converted, not English already there.
  if (/^[A-Za-z~]$/.test(key)) {
    const extend = run && run.to === pos && pos === el.selectionEnd;
    fieldRuns.set(el, extend ? { from: run.from, to: pos + 1 } : { from: pos, to: pos + 1 });
    return;
  }
  if (key === "Backspace" && run && run.to === pos && run.to > run.from) {
    fieldRuns.set(el, { from: run.from, to: pos - 1 });
    return;
  }
  if (!DELIMITER.test(key)) {
    if (key.length === 1 || key.startsWith("Arrow") || key === "Delete" || key === "Backspace") fieldRuns.delete(el);
    return;
  }
  fieldRuns.delete(el);
  if (pos !== el.selectionEnd) return;
  const before = el.value.slice(0, pos);
  const latin = before.match(/[A-Za-z~]+$/)?.[0];
  const word = latin && run && run.to === pos && pos - latin.length >= run.from ? latin : undefined;
  const prev = word ? before[before.length - word.length - 1] : before[before.length - 1];
  const dot = key === "." && (word || DEVANAGARI.test(prev ?? ""));
  if (!word && !dot) return;
  if (word && prev !== undefined && !OPENER.test(prev)) return;
  // Enter in a single-line input submits the form; convert the word and let it.
  const typed = key === "\n" ? "" : dot ? "।" : key;
  if (key !== "\n") e.preventDefault();
  const start = pos - (word?.length ?? 0);
  const insert = (word ? toHindi(word) : "") + typed;
  // setRangeText + an input event keeps React's controlled value in sync and undo working.
  el.setRangeText(insert, start, pos, "end");
  el.dispatchEvent(new Event("input", { bubbles: true }));
}
