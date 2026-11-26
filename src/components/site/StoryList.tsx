import type { ArticleCard } from "@/lib/types";
import { GridCard, ListCard } from "./Cards";

/** Phones: compact image+headline list. Tablet/desktop: grid. */
export function StoryList({ items, empty = "अभी कोई खबर नहीं है।" }: { items: ArticleCard[]; empty?: string }) {
  if (items.length === 0) {
    return <p className="rounded-lg bg-surface p-8 text-center text-muted">{empty}</p>;
  }
  return (
    <>
      <ul className="space-y-4 sm:hidden">
        {items.map((a) => (
          <li key={a.id} className="border-b border-line pb-4 last:border-0">
            <ListCard article={a} />
          </li>
        ))}
      </ul>
      <div className="hidden gap-x-5 gap-y-8 sm:grid sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
        {items.map((a) => (
          <GridCard key={a.id} article={a} showExcerpt />
        ))}
      </div>
    </>
  );
}

export function PageTitle({ title, subtitle }: { title: string; subtitle?: string }) {
  return (
    <header className="mb-6 border-l-4 border-brand pl-4">
      <h1 className="text-2xl font-extrabold sm:text-3xl">{title}</h1>
      {subtitle && <p className="mt-1 text-muted">{subtitle}</p>}
    </header>
  );
}
