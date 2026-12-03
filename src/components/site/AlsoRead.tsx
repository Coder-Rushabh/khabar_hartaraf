import Link from "next/link";
import type { ArticleCard } from "@/lib/types";
import { articlePath } from "@/lib/utils";
import { Cover } from "./Cards";

/**
 * "यह भी पढ़ें" (Also Read): three stories from the same category, placed
 * inside the article body after the 4th paragraph. Plain DoFollow internal
 * links (good for SEO and for readers).
 *
 * Phones: a stacked list (thumbnail left, headline right).
 * sm and up: three cards side by side (thumbnail on top).
 */
export function AlsoRead({ articles }: { articles: ArticleCard[] }) {
  if (articles.length === 0) return null;
  return (
    <aside aria-labelledby="also-read-title" className="my-7 rounded-lg border border-line bg-page p-4 sm:p-5">
      <h2 id="also-read-title" className="mb-3 flex items-center gap-2 text-lg font-extrabold leading-none">
        <span className="h-5 w-1 rounded-full bg-brand" aria-hidden />
        यह भी पढ़ें
      </h2>
      <ul className="grid gap-3 sm:grid-cols-3 sm:gap-4">
        {articles.map((a) => (
          <li key={a.id} className="min-w-0">
            <Link
              href={articlePath(a)}
              className="group flex gap-3 rounded-md focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand sm:flex-col sm:gap-2"
            >
              <Cover
                article={a}
                sizes="(min-width: 1024px) 250px, (min-width: 640px) 30vw, 112px"
                className="aspect-[4/3] w-28 shrink-0 rounded-md sm:aspect-video sm:w-full"
              />
              <span className="line-clamp-3 text-[15px] font-bold leading-snug group-hover:text-brand group-hover:underline sm:text-base">
                {a.title}
              </span>
            </Link>
          </li>
        ))}
      </ul>
    </aside>
  );
}
