import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { notFound, permanentRedirect } from "next/navigation";
import { Suspense } from "react";
import { getArticleBySlug, getLatest, getMostViewed, getRelated, getSettings } from "@/lib/data";
import { AdSlot, GridCard, NumberedItem, SectionHeader } from "@/components/site/Cards";
import { ShareBar, ViewTracker } from "@/components/site/ClientBits";
import { SITE_URL } from "@/lib/supabase/env";
import { articlePath, canOptimize, categoryPath, formatDateTime, readingMinutes, safeDecode, stripHtml } from "@/lib/utils";

export async function generateStaticParams() {
  const latest = await getLatest(20);
  // Cache Components needs at least one entry; unknown slugs render on demand.
  return latest.length
    ? latest.map((a) => {
        const [, category, slug] = articlePath(a).split("/");
        return { category, slug };
      })
    : [{ category: "news", slug: "placeholder" }];
}

export async function generateMetadata({ params }: PageProps<"/[category]/[slug]">): Promise<Metadata> {
  const { slug } = await params;
  const article = await getArticleBySlug(safeDecode(slug));
  if (!article) return { title: "खबर नहीं मिली" };
  const description = article.seo_description || article.excerpt || stripHtml(article.content).slice(0, 160);
  const url = articlePath(article);
  return {
    title: article.seo_title || article.title,
    description,
    alternates: { canonical: url },
    openGraph: {
      type: "article",
      url,
      title: article.title,
      description,
      publishedTime: article.published_at ?? undefined,
      modifiedTime: article.updated_at,
      section: article.category?.name,
      tags: article.tags,
      images: article.cover_image_url ? [{ url: article.cover_image_url }] : undefined,
    },
  };
}

export default function ArticlePage(props: PageProps<"/[category]/[slug]">) {
  return (
    <Suspense fallback={<ArticleSkeleton />}>
      <ArticleContent params={props.params} />
    </Suspense>
  );
}

async function ArticleContent({ params }: { params: Promise<{ category: string; slug: string }> }) {
  const { category, slug } = await params;
  const article = await getArticleBySlug(safeDecode(slug));
  if (!article) notFound();

  // Wrong or old category in the URL (e.g. the category was changed) → canonical URL.
  const path = articlePath(article);
  if (safeDecode(category) !== path.split("/")[1]) permanentRedirect(path);

  const [related, mostViewed, settings] = await Promise.all([
    getRelated(article.category_id, article.id, 4),
    getMostViewed(6),
    getSettings(),
  ]);

  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "NewsArticle",
    headline: article.title,
    description: article.excerpt ?? undefined,
    image: article.cover_image_url ? [article.cover_image_url] : undefined,
    datePublished: article.published_at,
    dateModified: article.updated_at,
    inLanguage: "hi-IN",
    articleSection: article.category?.name,
    keywords: article.tags.join(", "),
    mainEntityOfPage: `${SITE_URL}${path}`,
    author: { "@type": "Person", name: article.author_name || settings.site_name },
    publisher: { "@type": "NewsMediaOrganization", name: settings.site_name, url: SITE_URL },
  };

  return (
    <div className="grid gap-8 lg:grid-cols-[minmax(0,1fr)_320px]">
      <article className="min-w-0 rounded-lg bg-surface p-4 shadow-sm sm:p-7">
        <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd).replace(/</g, "\\u003c") }} />
        <ViewTracker articleId={article.id} />

        <nav className="mb-3 flex items-center gap-2 text-sm text-muted" aria-label="ब्रेडक्रम्ब">
          <Link href="/" className="hover:text-brand">होम</Link>
          {article.category && (
            <>
              <span>/</span>
              <Link href={categoryPath(article.category.slug)} className="font-semibold hover:text-brand" style={{ color: article.category.color }}>
                {article.category.name}
              </Link>
            </>
          )}
        </nav>

        <h1 className="text-[1.75rem] font-extrabold leading-tight sm:text-4xl">{article.title}</h1>
        {article.excerpt && <p className="mt-3 text-lg font-medium text-muted">{article.excerpt}</p>}

        <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-y border-line py-3">
          <div className="text-sm">
            <p className="font-bold">{article.author_name || `${settings.site_name} डेस्क`}</p>
            <p className="text-muted">
              प्रकाशित: {formatDateTime(article.published_at)} · {readingMinutes(article.content)} मिनट में पढ़ें
            </p>
          </div>
          <ShareBar title={article.title} path={path} />
        </div>

        {article.cover_image_url && (
          <figure className="mt-5">
            <div className="relative aspect-video overflow-hidden rounded-lg bg-line">
              <Image src={article.cover_image_url} alt={article.title} fill priority unoptimized={!canOptimize(article.cover_image_url)} sizes="(min-width: 1024px) 860px, 100vw" className="object-cover" />
            </div>
            {article.image_credit && <figcaption className="mt-1.5 text-xs text-muted">{article.image_credit}</figcaption>}
          </figure>
        )}

        <div className="article-body mt-6" dangerouslySetInnerHTML={{ __html: article.content }} />

        {article.tags.filter((t) => t !== "demo").length > 0 && (
          <div className="mt-8 flex flex-wrap gap-2">
            {article.tags
              .filter((t) => t !== "demo")
              .map((t) => (
                <Link key={t} href={`/tag/${encodeURIComponent(t)}`} className="rounded-full border border-line px-3 py-1 text-sm hover:border-brand hover:text-brand">
                  #{t}
                </Link>
              ))}
          </div>
        )}

        {settings.whatsapp_url && (
          <a href={settings.whatsapp_url} target="_blank" rel="noopener noreferrer" className="mt-8 block rounded-lg bg-[#25d366]/10 p-4 text-center font-bold text-[#128c4a] dark:text-[#4ade80]">
            ऐसी ही ताज़ा खबरों के लिए हमारा WhatsApp चैनल फ़ॉलो करें →
          </a>
        )}

        {related.length > 0 && (
          <section className="mt-10">
            <SectionHeader title="ये भी पढ़ें" />
            <div className="grid gap-5 sm:grid-cols-2">
              {related.map((a) => (
                <GridCard key={a.id} article={a} />
              ))}
            </div>
          </section>
        )}
      </article>

      <aside className="space-y-6 lg:sticky lg:top-14 lg:self-start">
        <AdSlot className="h-64" />
        {mostViewed.length > 0 && (
          <div className="rounded-lg bg-surface p-4 shadow-sm">
            <SectionHeader title="ट्रेंडिंग" />
            <ol className="-mt-2 divide-y divide-line">
              {mostViewed.map((a, i) => (
                <li key={a.id}>
                  <NumberedItem article={a} n={i + 1} />
                </li>
              ))}
            </ol>
          </div>
        )}
      </aside>
    </div>
  );
}

function ArticleSkeleton() {
  return (
    <div className="animate-pulse space-y-4 rounded-lg bg-surface p-7">
      <div className="h-4 w-32 rounded bg-line" />
      <div className="h-9 w-4/5 rounded bg-line" />
      <div className="h-9 w-3/5 rounded bg-line" />
      <div className="aspect-video rounded-lg bg-line" />
      <div className="h-4 rounded bg-line" />
      <div className="h-4 w-11/12 rounded bg-line" />
    </div>
  );
}
