import type { Metadata } from "next";
import { DEFAULT_OG_IMAGE, OG_BASE, pageMetadata, truncateWords } from "@/lib/seo";
import Image from "next/image";
import Link from "next/link";
import { notFound, permanentRedirect } from "next/navigation";
import {
  getArticleNotes,
  getArticleBySlug,
  getArticleByNumber,
  getAlsoRead,
  getAuthorById,
  getImageVariants,
  getCategoryPage,
  getLatest,
  getMostViewed,
  getReadNext,
  getRedirect,
  getSettings,
  getRelated,
  getTags,
  tagLabel,
} from "@/lib/data";
import { AvifPicture, GridCard, ListCard, NumberedItem, SectionHeader } from "@/components/site/Cards";
import { CategoryListing } from "@/components/site/CategoryListing";
import { ShareBar, ViewTracker } from "@/components/site/ClientBits";
import { pageParam } from "@/components/site/Pagination";
import { SocialEmbeds } from "@/components/site/SocialEmbeds";
import { Ad } from "@/components/site/Ads";
import { JsonLd, LOGO, articleAuthorSchema, breadcrumbSchema, toIST } from "@/lib/schema";
import { SITE_URL } from "@/lib/supabase/env";
import { applyLinkPolicy, bodyImageUrls } from "@/lib/links";
import { buildToc } from "@/lib/toc";
import { TableOfContents } from "@/components/site/TableOfContents";
import { AlsoRead } from "@/components/site/AlsoRead";
import { ReadingProgress } from "@/components/site/ReadingProgress";
import { ExpandableArticle } from "@/components/site/ExpandableArticle";
import { TrendingList } from "@/components/site/TrendingList";
import { splitForAlsoRead } from "@/lib/also-read";
import type { Article, Author } from "@/lib/types";
import {
  articlePath,
  authorPath,
  canOptimize,
  categoryPath,
  formatDateTime,
  readingMinutes,
  safeDecode,
  stripHtml,
  topicPath,
} from "@/lib/utils";

// Resolve on the server before streaming: real 404s and real permanent redirects.
export const instant = false;

/**
 * Two-segment URLs. The folder names are historical; the segments mean:
 *
 *   /<post-slug>/<number>     → article (canonical form, e.g. /maharashtra-politics-update/125)
 *   /<section>/<sub-category> → sub-category listing, e.g. /india/uttar-pradesh
 *   /<section>/<post-slug>    → OLD article URL → 301 to /<post-slug>/<number>
 *
 * Any non-canonical form of an article URL (old structure, edited slug,
 * capital letters) permanently redirects to the one canonical URL, so each
 * story is reachable at exactly one address.
 */
export async function generateStaticParams() {
  const latest = (await getLatest(20)).filter((a) => a.article_no);
  // Cache Components needs at least one entry; other URLs render on demand.
  return latest.length
    ? latest.map((a) => ({ category: a.slug, slug: String(a.article_no) }))
    : [{ category: "news", slug: "placeholder" }];
}

type Resolved =
  | { kind: "subcategory"; data: Awaited<ReturnType<typeof getCategoryPage>> }
  | { kind: "article"; article: Article }
  | null;

async function resolve(first: string, second: string, page: number): Promise<Resolved> {
  // /<slug>/<number>
  if (/^\d{1,15}$/.test(second)) {
    const article = await getArticleByNumber(Number(second));
    if (article) return { kind: "article", article };
  }
  // /<section>/<sub-category>
  const sub = await getCategoryPage(second, page, 13);
  if (sub.category?.parent?.slug === first) return { kind: "subcategory", data: sub };
  // Old /<section>/<post-slug>
  const article = await getArticleBySlug(second);
  return article ? { kind: "article", article } : null;
}

export async function generateMetadata({ params, searchParams }: PageProps<"/[category]/[slug]">): Promise<Metadata> {
  const { category, slug } = await params;
  const page = pageParam(await searchParams);
  const r = await resolve(safeDecode(category), safeDecode(slug), page);
  if (!r) return { title: "पेज नहीं मिला" };

  if (r.kind === "subcategory") {
    const c = r.data.category!;
    return pageMetadata({
      title: `${c.name} की ताज़ा खबरें${page > 1 ? ` – पेज ${page}` : ""}`,
      description: c.description || `${c.name} से जुड़ी सभी ताज़ा हिंदी खबरें।`,
      path: categoryPath(c) + (page > 1 ? `?page=${page}` : ""),
    });
  }

  const a = r.article;
  const tagList = await getTags();
  const description = a.seo_description || a.excerpt || truncateWords(stripHtml(a.content), 160);
  const url = articlePath(a);
  const shareImage = a.og_image_url || a.cover_image_url;
  return {
    title: a.seo_title || a.title,
    description,
    alternates: { canonical: a.canonical_url || url },
    openGraph: {
      type: "article",
      locale: OG_BASE.locale,
      siteName: OG_BASE.siteName,
      url,
      title: a.seo_title || a.title,
      description,
      publishedTime: toIST(a.published_at),
      modifiedTime: toIST(a.updated_at),
      section: a.category?.name,
      tags: a.tags.map((t) => tagLabel(t, tagList)),
      images: shareImage ? [{ url: shareImage, width: 1200, alt: a.image_caption || a.title }] : [DEFAULT_OG_IMAGE],
    },
    twitter: { card: "summary_large_image", images: shareImage ? [shareImage] : [DEFAULT_OG_IMAGE.url] },
    robots: { index: true, follow: true, "max-image-preview": "large", "max-snippet": -1, "max-video-preview": -1 },
  };
}

export default async function Page({ params, searchParams }: PageProps<"/[category]/[slug]">) {
  const { category, slug } = await params;
  const section = safeDecode(category);
  const key = safeDecode(slug);
  const page = pageParam(await searchParams);
  const r = await resolve(section, key, page);

  if (!r) {
    const to = await getRedirect(`/${section}/${key}`);
    if (to) permanentRedirect(to);
    notFound();
  }
  if (r.kind === "subcategory") {
    if (page > r.data.articles.pages) notFound();
    return <CategoryListing data={r.data} />;
  }

  // Old structure, edited slug or wrong case → the one canonical address (301/308).
  const path = articlePath(r.article);
  if (`/${section}/${key}` !== path) permanentRedirect(path);
  return <ArticleView article={r.article} path={path} />;
}

async function ArticleView({ article, path }: { article: Article; path: string }) {
  const [mostViewed, latestAll, settings, author, readNext, notes, tagList] = await Promise.all([
    getMostViewed(8),
    getLatest(8),
    getSettings(),
    getAuthorById(article.author_id),
    getReadNext(article.published_at, article.id),
    getArticleNotes(article.id),
    getTags(),
  ]);
  // Never repeat the current story, or the "आगे पढ़ें" story shown near the end.
  const skip = [article.id, ...(readNext ? [readNext.id] : [])];
  // "यह भी पढ़ें": the 3 newest stories from the same category (inside the body).
  const alsoRead = await getAlsoRead({ id: article.id, category_id: article.category_id }, 3, skip);
  // "संबंधित खबरें" at the end: tag/category matches not already suggested above.
  const related = await getRelated(
    { id: article.id, category_id: article.category_id, tags: article.tags },
    6,
    [...skip, ...alsoRead.map((a) => a.id)],
  );
  // Most-read stories (never the one being read) and the newest ones for the sidebar.
  const trendingHere = mostViewed.filter((a) => a.id !== article.id).slice(0, 4);
  const latestSide = latestAll.filter((a) => a.id !== article.id).slice(0, 6);
  const updates = notes.filter((n) => n.kind === "update");
  const corrections = notes.filter((n) => n.kind === "correction");

  const byline = article.author_name || author?.full_name || `${settings.site_name} डेस्क`;
  const updated =
    article.published_at && new Date(article.updated_at).getTime() - new Date(article.published_at).getTime() > 5 * 60_000
      ? article.updated_at
      : null;
  const tags = article.tags.filter((t) => t !== "demo");

  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "NewsArticle",
    headline: article.title,
    description: article.excerpt ?? undefined,
    image: article.og_image_url || article.cover_image_url ? [article.og_image_url || article.cover_image_url] : undefined,
    datePublished: toIST(article.published_at),
    dateModified: toIST(article.updated_at),
    inLanguage: "hi-IN",
    articleSection: article.category?.name,
    keywords: tags.map((t) => tagLabel(t, tagList)).join(", "),
    mainEntityOfPage: `${SITE_URL}${path}`,
    author: articleAuthorSchema(byline, author),
    publisher: {
      "@type": "NewsMediaOrganization",
      "@id": `${SITE_URL}/#organization`,
      name: settings.site_name,
      url: SITE_URL,
      logo: LOGO,
    },
    correction: corrections.map((c) => ({ "@type": "CorrectionComment", text: c.body, datePublished: toIST(c.created_at) })),
  };
  // H2/H3 get ids + a table of contents; links get the DoFollow/NoFollow policy.
  // In-body images with stored AVIF copies are served as <picture> (AVIF + original fallback).
  const avif = await getImageVariants(bodyImageUrls(article.content));
  const toc = buildToc(applyLinkPolicy(article.content, { imgAlt: article.title, avif }));
  const [bodyBefore, bodyAfter] = splitForAlsoRead(toc.html);
  const crumbs = [
    ...(article.category?.parent ? [{ name: article.category.parent.name, path: categoryPath(article.category.parent.slug) }] : []),
    ...(article.category ? [{ name: article.category.name, path: categoryPath(article.category) }] : []),
    { name: article.title, path },
  ];

  return (
    <div className="grid gap-8 lg:grid-cols-[minmax(0,1fr)_320px]">
      <ReadingProgress target="#article-main" />
      <article id="article-main" className="min-w-0 sm:rounded-lg sm:bg-surface sm:p-7 sm:shadow-sm">
        <JsonLd data={[jsonLd, breadcrumbSchema(crumbs)]} />
        <ViewTracker articleId={article.id} />

        <nav className="mb-3 flex flex-wrap items-center gap-2 text-sm text-muted" aria-label="ब्रेडक्रम्ब">
          <Link href="/" className="hover:text-brand">होम</Link>
          {article.category?.parent && (
            <>
              <span aria-hidden>/</span>
              <Link href={categoryPath(article.category.parent.slug)} className="hover:text-brand">
                {article.category.parent.name}
              </Link>
            </>
          )}
          {article.category && (
            <>
              <span aria-hidden>/</span>
              <Link href={categoryPath(article.category)} className="font-semibold hover:text-brand" style={{ color: article.category.color }}>
                {article.category.name}
              </Link>
            </>
          )}
        </nav>

        <h1 className="text-[1.6rem] font-extrabold leading-snug sm:text-4xl">{article.title}</h1>
        {article.excerpt && <p className="mt-3 text-lg font-medium leading-relaxed text-muted">{article.excerpt}</p>}

        {/* Byline */}
        <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-y border-line py-3">
          <div className="flex items-center gap-3">
            <AuthorAvatar author={author} name={byline} size={44} />
            <div className="text-sm leading-snug">
              {author ? (
                <Link href={authorPath(author.slug)} className="font-bold hover:text-brand">{byline}</Link>
              ) : (
                <p className="font-bold">{byline}</p>
              )}
              <p className="text-muted">
                <span>प्रकाशित: <time dateTime={toIST(article.published_at)}>{formatDateTime(article.published_at)}</time></span>
                {updated && (
                  <span> · अपडेट: <time dateTime={toIST(updated)}>{formatDateTime(updated)}</time></span>
                )}
                <span> · {readingMinutes(article.content)} मिनट</span>
              </p>
            </div>
          </div>
          <ShareBar title={article.title} path={path} hashtags={article.social_hashtags} />
        </div>

        {article.ai_assisted && (
          <p className="mt-4 rounded-md border border-line bg-page p-3 text-sm" role="note">
            <b>AI की मदद से तैयार:</b> यह खबर AI टूल की मदद से लिखी गई है और प्रकाशन से पहले हमारे संपादक ने इसकी जाँच की है।{" "}
            <Link href="/fact-checking-policy" className="font-semibold text-brand underline">हमारी AI नीति</Link>
          </p>
        )}

        {updates.length > 0 && (
          <div className="mt-4 rounded-md border-l-4 border-accent bg-accent/10 p-3 text-sm" role="note">
            {updates.map((n) => (
              <p key={n.id}>
                <b>अपडेट ({formatDateTime(n.created_at)}):</b> {n.body}
              </p>
            ))}
          </div>
        )}

        {article.cover_image_url && (
          <figure key={article.id} className="-mx-4 mt-5 sm:mx-0">
            {/* "article-hero": the card image tapped on the previous page morphs into this one */}
            <div data-vt-hero style={{ viewTransitionName: "article-hero" }} className="relative aspect-video overflow-hidden bg-line sm:rounded-lg">
              <AvifPicture srcset={article.cover_avif} sizes="(min-width: 1024px) 860px, 100vw">
              <Image
                src={article.cover_image_url}
                alt={article.image_caption || article.title}
                fill
                loading="eager"
                fetchPriority="high"
                placeholder={article.cover_blur ? "blur" : "empty"}
                blurDataURL={article.cover_blur ?? undefined}
                unoptimized={!canOptimize(article.cover_image_url)}
                sizes="(min-width: 1024px) 860px, 100vw"
                className="object-cover"
              />
              </AvifPicture>
            </div>
            {(article.image_caption || article.image_credit) && (
              <figcaption className="mt-1.5 px-4 text-sm text-muted sm:px-0">
                {article.image_caption}
                {article.image_caption && article.image_credit && " · "}
                {article.image_credit && <span className="text-xs">फ़ोटो: {article.image_credit}</span>}
              </figcaption>
            )}
          </figure>
        )}

        <TableOfContents items={toc.items} />
        {/* Preview + "और पढ़ें" — expands inline; full text is in the HTML for search engines. */}
        <ExpandableArticle long={stripHtml(article.content).length > 900 || /<(img|iframe)\b/.test(article.content)}>
          <div className="article-body mt-6" dangerouslySetInnerHTML={{ __html: bodyBefore }} />
          <AlsoRead articles={alsoRead} />
          {bodyAfter && <div className="article-body" dangerouslySetInnerHTML={{ __html: bodyAfter }} />}
        </ExpandableArticle>
        <SocialEmbeds />

        <TrendingList articles={trendingHere} />

        {corrections.length > 0 && (
          <aside className="mt-8 rounded-md border border-line bg-page p-4 text-sm" aria-label="सुधार">
            {corrections.map((n) => (
              <p key={n.id} className="mt-2 first:mt-0">
                <b className="text-brand">सुधार ({formatDateTime(n.created_at)}):</b> {n.body}
              </p>
            ))}
            <p className="mt-2 text-xs text-muted">
              हमारी <Link href="/corrections" className="underline">सुधार नीति</Link> पढ़ें।
            </p>
          </aside>
        )}

        <Ad slot="article_inline" className="mt-8 h-[250px] sm:h-[100px]" />

        {tags.length > 0 && (
          <div className="mt-8 flex flex-wrap gap-2">
            {tags.map((t) => (
              <Link key={t} href={topicPath(t)} className="inline-flex min-h-11 items-center rounded-full border border-line px-4 text-sm hover:border-brand hover:text-brand">
                {tagLabel(t, tagList)}
              </Link>
            ))}
          </div>
        )}

        <div className="mt-6 sm:hidden">
          <p className="mb-2 text-sm font-semibold">यह खबर शेयर करें</p>
          <ShareBar title={article.title} path={path} hashtags={article.social_hashtags} />
        </div>

        {author && (
          <section className="mt-8 flex gap-4 rounded-lg border border-line p-4">
            <AuthorAvatar author={author} name={byline} size={64} />
            <div className="min-w-0">
              <Link href={authorPath(author.slug)} className="text-lg font-bold hover:text-brand">{author.full_name}</Link>
              {author.bio && <p className="mt-1 text-sm leading-relaxed text-muted">{author.bio}</p>}
              <Link href={authorPath(author.slug)} className="mt-2 inline-block text-sm font-semibold text-brand">
                सभी खबरें →
              </Link>
            </div>
          </section>
        )}

        {settings.whatsapp_url && (
          <a href={settings.whatsapp_url} target="_blank" rel="noopener noreferrer" className="mt-8 block rounded-lg bg-[#25d366]/10 p-4 text-center font-bold text-[#15803d] dark:text-[#4ade80]">
            ऐसी ही ताज़ा खबरों के लिए हमारा WhatsApp चैनल फ़ॉलो करें →
          </a>
        )}

        {readNext && (
          <section className="mt-8 rounded-lg bg-page p-4">
            <p className="mb-3 text-sm font-bold uppercase tracking-wide text-brand">आगे पढ़ें</p>
            <ListCard article={readNext} />
          </section>
        )}

        {related.length > 0 && (
          <section className="mt-10 border-t border-line pt-6" aria-labelledby="related-title">
            <h2 id="related-title" className="mb-4 flex items-center gap-2 text-xl font-extrabold">
              <span className="h-6 w-1 rounded-full bg-brand" aria-hidden />
              संबंधित खबरें
            </h2>
            <div className="grid gap-5 sm:grid-cols-2 xl:grid-cols-3">
              {related.map((a) => (
                <GridCard key={a.id} article={a} />
              ))}
            </div>
          </section>
        )}
      </article>

      <aside className="space-y-6 lg:sticky lg:top-14 lg:self-start">
        <Ad slot="article_sidebar" className="h-[250px]" />
        {/* Trending is in the article column; the sidebar shows the newest stories instead. */}
        {latestSide.length > 0 && (
          <div className="rounded-lg bg-surface p-4 shadow-sm">
            <SectionHeader title="ताज़ा खबरें" href="/latest" />
            <ol className="-mt-2 divide-y divide-line">
              {latestSide.map((a, i) => (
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

function AuthorAvatar({ author, name, size }: { author: Author | null; name: string; size: number }) {
  if (author?.avatar_url) {
    return (
      <Image
        src={author.avatar_url}
        alt={name}
        width={size}
        height={size}
        unoptimized={!canOptimize(author.avatar_url)}
        className="shrink-0 rounded-full object-cover"
        style={{ width: size, height: size }}
      />
    );
  }
  return (
    <span
      aria-hidden
      className="grid shrink-0 place-items-center rounded-full bg-brand font-bold text-white"
      style={{ width: size, height: size, fontSize: size * 0.42 }}
    >
      {name.trim().charAt(0)}
    </span>
  );
}
