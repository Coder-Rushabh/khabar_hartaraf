import Link from "next/link";
import type { ArticleCard } from "@/lib/types";
import { articlePath } from "@/lib/utils";

/**
 * "यह भी पढ़ें" (Also Read) — two internal stories placed inside the article
 * body. Plain DoFollow internal links (good for SEO and for readers).
 */
export function AlsoRead({ articles }: { articles: ArticleCard[] }) {
  if (articles.length === 0) return null;
  return (
    <aside aria-labelledby="also-read-title" className="my-6 rounded-r-lg border-l-4 border-brand bg-page px-4 py-3">
      <p id="also-read-title" className="text-sm font-extrabold text-brand">
        यह भी पढ़ें
      </p>
      <ul className="mt-1 divide-y divide-line">
        {articles.map((a) => (
          <li key={a.id}>
            <Link href={articlePath(a)} className="group flex gap-2 py-2 text-[17px] font-bold leading-snug">
              <span className="shrink-0 text-brand" aria-hidden>
                ›
              </span>
              <span className="group-hover:text-brand group-hover:underline">{a.title}</span>
            </Link>
          </li>
        ))}
      </ul>
    </aside>
  );
}
