import Link from "next/link";
import type { ArticleCard } from "@/lib/types";
import { articlePath } from "@/lib/utils";
import { Cover } from "./Cards";

/**
 * "ट्रेंडिंग" block: red tab heading on a red rule, then thumbnail + headline
 * rows, closed by a red rule. Driven by real view counts (most-read stories).
 */
export function TrendingList({ articles, title = "ट्रेंडिंग" }: { articles: ArticleCard[]; title?: string }) {
  if (articles.length === 0) return null;
  return (
    <section aria-labelledby="trending-block-h" className="mt-10 border-b-[3px] border-brand pb-2">
      <div className="border-b-[3px] border-brand">
        <h2 id="trending-block-h" className="inline-block rounded-t-sm bg-brand px-4 py-1.5 text-lg font-bold text-white">
          <Link href="/trending">{title}</Link>
        </h2>
      </div>
      <ul>
        {articles.map((a) => (
          <li key={a.id}>
            <Link href={articlePath(a)} className="group flex items-start gap-4 py-4">
              <Cover article={a} sizes="(min-width: 640px) 180px, 112px" className="aspect-[16/9] w-28 shrink-0 sm:w-44" />
              <h3 className="line-clamp-3 text-[15px] font-semibold leading-relaxed group-hover:text-brand sm:text-lg sm:leading-relaxed">
                {a.title}
              </h3>
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}
