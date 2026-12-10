import Link from "next/link";
import type { CategoryPage } from "@/lib/data";
import { categoryPath } from "@/lib/utils";
import { GridCard, ListCard, OverlayCard } from "./Cards";
import { Ad } from "./Ads";
import { Pagination } from "./Pagination";
import { JsonLd, breadcrumbSchema } from "@/lib/schema";

/** Shared body for /politics and /india/uttar-pradesh */
export function CategoryListing({ data }: { data: CategoryPage }) {
  const { category, children, articles } = data;
  if (!category) return null;
  const path = categoryPath(category);
  const [lead, ...rest] = articles.items;
  const first = articles.page === 1;

  const crumbs = [
    ...(category.parent ? [{ name: category.parent.name, path: categoryPath(category.parent.slug) }] : []),
    { name: category.name, path },
  ];
  return (
    <div>
      <JsonLd data={breadcrumbSchema(crumbs)} />
      <nav className="mb-2 flex items-center gap-2 text-sm text-muted" aria-label="ब्रेडक्रम्ब">
        <Link href="/" className="hover:text-brand">होम</Link>
        {category.parent && (
          <>
            <span aria-hidden>/</span>
            <Link href={categoryPath(category.parent.slug)} className="hover:text-brand">{category.parent.name}</Link>
          </>
        )}
        <span aria-hidden>/</span>
        {first ? (
          <span aria-current="page" className="font-semibold text-ink">{category.name}</span>
        ) : (
          <>
            <Link href={path} className="hover:text-brand">{category.name}</Link>
            <span aria-hidden>/</span>
            <span aria-current="page" className="font-semibold text-ink">पेज {articles.page}</span>
          </>
        )}
      </nav>
      <header className="mb-5 border-l-4 pl-4" style={{ borderColor: category.color }}>
        <h1 className="text-2xl font-extrabold sm:text-3xl">
          {category.name}
          {!first && <span className="font-bold text-muted"> – पेज {articles.page}</span>}
        </h1>
        {first && category.description && <p className="mt-1 text-muted">{category.description}</p>}
      </header>

      {children.length > 0 && (
        <ul className="no-scrollbar -mx-4 mb-6 flex gap-2 overflow-x-auto px-4">
          {children.map((c) => (
            <li key={c.id}>
              <Link
                href={categoryPath({ slug: c.slug, parent: { slug: category.slug } })}
                className="block min-h-11 whitespace-nowrap rounded-full border border-line bg-surface px-4 py-2.5 text-sm font-semibold hover:border-brand hover:text-brand"
              >
                {c.name}
              </Link>
            </li>
          ))}
        </ul>
      )}

      {articles.items.length === 0 ? (
        <p className="rounded-lg bg-surface p-8 text-center text-muted">इस श्रेणी में अभी कोई खबर नहीं है।</p>
      ) : (
        <div className="grid gap-8 lg:grid-cols-[minmax(0,1fr)_300px]">
          <div>
            {first && lead && (
              <div className="mb-6">
                <OverlayCard article={lead} large preload />
              </div>
            )}
            {/* Phones: compact list. Larger screens: grid. */}
            <ul className="space-y-4 sm:hidden">
              {(first ? rest : articles.items).map((a) => (
                <li key={a.id} className="border-b border-line pb-4 last:border-0">
                  <ListCard article={a} />
                </li>
              ))}
            </ul>
            <div className="hidden gap-x-5 gap-y-8 sm:grid sm:grid-cols-2 xl:grid-cols-3">
              {(first ? rest : articles.items).map((a) => (
                <GridCard key={a.id} article={a} showExcerpt />
              ))}
            </div>
            <Pagination basePath={path} page={articles.page} pages={articles.pages} />
          </div>
          <aside className="hidden lg:block">
            <Ad slot="category_sidebar" className="sticky top-14 h-[600px]" />
          </aside>
        </div>
      )}
    </div>
  );
}
