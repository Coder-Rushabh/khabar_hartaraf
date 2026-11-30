import { groupToc, type TocItem } from "@/lib/toc";

/**
 * "इस लेख में" box built from the article's H2/H3 headings. Uses a native
 * <details> so it is collapsible with no JavaScript and works everywhere.
 * H3s are nested under the H2 before them and numbered 1.1, 1.2 …
 */
export function TableOfContents({ items }: { items: TocItem[] }) {
  if (items.length === 0) return null;

  const groups = groupToc(items);

  return (
    <nav aria-labelledby="toc-title" className="mt-6 rounded-lg border border-line bg-page">
      <details open className="group">
        <summary className="flex min-h-12 cursor-pointer list-none items-center justify-between gap-3 px-4 py-2 [&::-webkit-details-marker]:hidden">
          <span id="toc-title" className="flex items-center gap-2 text-base font-extrabold">
            <span className="h-5 w-1 rounded-full bg-brand" aria-hidden />
            इस लेख में
            <span className="text-sm font-medium text-muted">({items.length})</span>
          </span>
          <svg
            width="18"
            height="18"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2.5"
            className="shrink-0 text-muted transition-transform group-open:rotate-180"
            aria-hidden
          >
            <path d="m6 9 6 6 6-6" />
          </svg>
        </summary>

        <ol className="border-t border-line px-4 py-3 text-[15px] leading-snug">
          {groups.map(({ item, children }, i) => (
            <li key={item.id} className="py-1">
              <a href={`#${item.id}`} className="flex gap-2 py-1 font-semibold hover:text-brand">
                <span className="min-w-5 shrink-0 text-brand">{i + 1}.</span>
                <span>{item.text}</span>
              </a>
              {children.length > 0 && (
                <ol className="ml-7 border-l border-line pl-3">
                  {children.map((c, j) => (
                    <li key={c.id}>
                      <a href={`#${c.id}`} className="flex gap-2 py-1.5 text-muted hover:text-brand">
                        <span className="shrink-0 tabular-nums">{i + 1}.{j + 1}</span>
                        <span>{c.text}</span>
                      </a>
                    </li>
                  ))}
                </ol>
              )}
            </li>
          ))}
        </ol>
      </details>
    </nav>
  );
}
