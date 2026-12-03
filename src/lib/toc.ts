/**
 * Automatic table of contents for article HTML.
 *
 * Gives every <h2>/<h3> a stable, readable id (Hindi text is kept as-is, e.g.
 * #मुख्य-बातें) and returns the list of headings for the TOC. Runs at render
 * time, so every article — old or new — gets it without re-saving.
 */

export type TocItem = { id: string; text: string; level: 2 | 3 };

const ENTITIES: Record<string, string> = { amp: "&", lt: "<", gt: ">", quot: '"', "#39": "'", apos: "'", nbsp: " " };

function headingText(inner: string) {
  return inner
    .replace(/<[^>]+>/g, "")
    .replace(/&(#\d+|#x[0-9a-f]+|[a-z]+);/gi, (m, e: string) => {
      const k = e.toLowerCase();
      if (k in ENTITIES) return ENTITIES[k];
      if (k.startsWith("#x")) return String.fromCodePoint(parseInt(k.slice(2), 16));
      if (k.startsWith("#")) return String.fromCodePoint(parseInt(k.slice(1), 10));
      return m;
    })
    .replace(/\s+/g, " ")
    .trim();
}

function headingId(text: string) {
  return (
    text
      .normalize("NFC")
      .toLowerCase()
      .replace(/[^\p{L}\p{M}\p{N}]+/gu, "-")
      .replace(/^-+|-+$/g, "")
      .slice(0, 80) || "section"
  );
}

/**
 * Number an author typed at the start of a heading ("1. ", "2) ", "1.2 - ", "३: ").
 * The TOC adds its own 1, 1.1 … numbering, so keeping these showed "1. 1. …".
 * Needs a separator after the number, so "2026 में चुनाव" or "5G सेवा" stay intact.
 */
const LEADING_NUMBER = /^\(?[0-9०-९]{1,2}(?:\.[0-9०-९]{1,2})*\s*[.):\-–—]\s*(?=\S)/;

/** Heading text as shown in the TOC: without the author's own leading number. */
export function tocLabel(text: string) {
  const label = text.replace(LEADING_NUMBER, "").trim();
  return label || text;
}

/**
 * Nest H3s under the H2 before them (an H3 before any H2 stands on its own).
 * Shared by the public TOC and the editor's preview so numbering matches.
 */
export function groupToc<T extends { level: 2 | 3 }>(items: T[]): { item: T; children: T[] }[] {
  const groups: { item: T; children: T[] }[] = [];
  for (const it of items) {
    const last = groups[groups.length - 1];
    if (it.level === 3 && last && last.item.level === 2) last.children.push(it);
    else groups.push({ item: it, children: [] });
  }
  return groups;
}

export function buildToc(html: string): { html: string; items: TocItem[] } {
  const items: TocItem[] = [];
  const used = new Map<string, number>();

  const out = html.replace(/<h([23])((?:\s[^>]*)?)>([\s\S]*?)<\/h\1>/gi, (match, lvl: string, attrs: string, inner: string) => {
    const text = headingText(inner);
    if (!text) return match;

    const existing = /\sid="([^"]+)"/i.exec(attrs)?.[1];
    let id = existing ?? headingId(text);
    if (!existing) {
      const n = used.get(id) ?? 0;
      used.set(id, n + 1);
      if (n > 0) id = `${id}-${n + 1}`;
    }
    items.push({ id, text: tocLabel(text), level: lvl === "2" ? 2 : 3 });
    return existing ? match : `<h${lvl}${attrs} id="${id}">${inner}</h${lvl}>`;
  });

  return { html: out, items };
}
