/** The "यह भी पढ़ें" box goes right after this paragraph of the story. */
export const ALSO_READ_AFTER = 4;

/**
 * Where to place the "यह भी पढ़ें" (Also Read) box inside the story.
 *
 * Splits the article HTML right after the 4th top-level paragraph, counting
 * only paragraphs that have text (empty <p></p> spacer lines don't count) and
 * that are not inside a list, quote, figure, table or embed, so the HTML on
 * both sides stays valid. Stories with fewer than 4 such paragraphs get the
 * box after their last paragraph.
 */
export function splitForAlsoRead(html: string, after = ALSO_READ_AFTER): [before: string, after: string] {
  const re = /<(\/?)(ul|ol|li|blockquote|figure|table|div|pre)\b[^>]*>|<p\b[^>]*>|<\/p>/gi;
  let depth = 0;
  let openAt = -1; // offset right after the current top-level <p ...>
  let last = -1; // offset right after the last counted </p>
  let count = 0;
  for (let m: RegExpExecArray | null; (m = re.exec(html)); ) {
    const tag = m[0];
    if (m[2]) {
      depth = Math.max(0, depth + (m[1] ? -1 : 1));
    } else if (depth === 0 && tag[1] !== "/") {
      openAt = m.index + tag.length;
    } else if (depth === 0 && openAt >= 0) {
      const text = html.slice(openAt, m.index).replace(/<[^>]*>|&nbsp;|&#160;|\s/gi, "");
      openAt = -1;
      if (!text) continue;
      last = m.index + tag.length;
      if (++count === after) break;
    }
  }
  if (last < 0) return [html, ""];
  return [html.slice(0, last), html.slice(last)];
}
