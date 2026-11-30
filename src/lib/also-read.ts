/**
 * Where to place the "यह भी पढ़ें" (Also Read) box inside the story.
 *
 * Splits the article HTML after a top-level paragraph near the middle (never
 * before the 2nd paragraph), counting only paragraphs that are not inside a
 * list, quote, figure or embed — so the HTML on both sides stays valid.
 * Short stories with fewer than 2 such paragraphs get the box at the end.
 */
export function splitForAlsoRead(html: string): [before: string, after: string] {
  const re = /<(\/?)(ul|ol|li|blockquote|figure|table|div|pre)\b[^>]*>|<\/p>/gi;
  const ends: number[] = []; // string offsets right after each top-level </p>
  let depth = 0;
  for (let m: RegExpExecArray | null; (m = re.exec(html)); ) {
    if (m[2]) depth = Math.max(0, depth + (m[1] ? -1 : 1));
    else if (depth === 0) ends.push(m.index + m[0].length);
  }
  if (ends.length < 2) return [html, ""];

  const at = ends[Math.max(1, Math.floor(ends.length / 2) - 1)];
  return [html.slice(0, at), html.slice(at)];
}
