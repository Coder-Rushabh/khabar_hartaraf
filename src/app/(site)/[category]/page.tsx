import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { getCategories, getCategoryWithArticles } from "@/lib/data";
import { GridCard, OverlayCard } from "@/components/site/Cards";
import { categoryPath, safeDecode } from "@/lib/utils";

const PER_PAGE = 13;

export async function generateStaticParams() {
  const categories = await getCategories();
  return categories.length ? categories.map((c) => ({ category: c.slug })) : [{ category: "national" }];
}

export async function generateMetadata({ params }: PageProps<"/[category]">): Promise<Metadata> {
  const { category: slug } = await params;
  const { category } = await getCategoryWithArticles(safeDecode(slug), 1, 1);
  if (!category) return { title: "श्रेणी नहीं मिली" };
  return {
    title: `${category.name} की ताज़ा खबरें`,
    description: category.description ?? `${category.name} से जुड़ी सभी ताज़ा हिंदी खबरें पढ़ें।`,
    alternates: { canonical: categoryPath(category.slug) },
  };
}

export default function CategoryPage(props: PageProps<"/[category]">) {
  return (
    <Suspense fallback={<div className="h-96 animate-pulse rounded-lg bg-surface" />}>
      <CategoryContent {...props} />
    </Suspense>
  );
}

async function CategoryContent({ params, searchParams }: PageProps<"/[category]">) {
  const { category: slug } = await params;
  const sp = await searchParams;
  const page = Math.max(1, Number(sp.page) || 1);
  const { category, articles, total } = await getCategoryWithArticles(safeDecode(slug), page, PER_PAGE);
  if (!category) notFound();

  const pages = Math.max(1, Math.ceil(total / PER_PAGE));
  const [lead, ...rest] = articles;

  return (
    <div>
      <header className="mb-6 border-l-4 pl-4" style={{ borderColor: category.color }}>
        <h1 className="text-3xl font-extrabold">{category.name}</h1>
        {category.description && <p className="mt-1 text-muted">{category.description}</p>}
      </header>

      {articles.length === 0 ? (
        <p className="rounded-lg bg-surface p-8 text-center text-muted">इस श्रेणी में अभी कोई खबर नहीं है।</p>
      ) : (
        <>
          {page === 1 && lead && (
            <div className="mb-8">
              <OverlayCard article={lead} large priority />
            </div>
          )}
          <div className="grid gap-x-5 gap-y-8 sm:grid-cols-2 lg:grid-cols-4">
            {(page === 1 ? rest : articles).map((a) => (
              <GridCard key={a.id} article={a} showExcerpt />
            ))}
          </div>
        </>
      )}

      {pages > 1 && (
        <nav className="mt-10 flex items-center justify-center gap-3" aria-label="पेज">
          {page > 1 && (
            <Link href={`${categoryPath(category.slug)}?page=${page - 1}`} className="rounded-full border border-line bg-surface px-4 py-2 font-semibold hover:border-brand">
              ← पिछला
            </Link>
          )}
          <span className="text-sm text-muted">
            पेज {page} / {pages}
          </span>
          {page < pages && (
            <Link href={`${categoryPath(category.slug)}?page=${page + 1}`} className="rounded-full border border-line bg-surface px-4 py-2 font-semibold hover:border-brand">
              अगला →
            </Link>
          )}
        </nav>
      )}
    </div>
  );
}
