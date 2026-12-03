import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { getCategories, getFlagged, getHomeSections, getLatest, getMostViewed, getSettings, getVideos } from "@/lib/data";
import { GridCard, ListCard, NumberedItem, OverlayCard, SectionHeader, StackCard } from "@/components/site/Cards";
import { PlayIcon, WhatsappIcon } from "@/components/site/icons";
import type { ArticleCard, Category } from "@/lib/types";
import { articlePath, categoryPath, formatDateTime, videoPath } from "@/lib/utils";
import { Ad } from "@/components/site/Ads";
import { JsonLd, organizationSchema, websiteSchema } from "@/lib/schema";
import { DEFAULT_OG_IMAGE, HOME_TITLE, OG_BASE, SITE_DESCRIPTION } from "@/lib/seo";

// Homepage: <title> and meta description fall back to the root layout's
// defaults; og:title/og:description are set here so shared links match.
// Robots (max-image-preview:large) come from the root layout.
// Guard: the whole homepage must be prerendered with its stories in the HTML
// (no loading placeholder). The build fails if something makes it request-time.
export const ensureStatic = "navigation";

export const metadata: Metadata = {
  openGraph: { ...OG_BASE, url: "/", title: HOME_TITLE, description: SITE_DESCRIPTION, images: [DEFAULT_OG_IMAGE] },
  alternates: { canonical: "/", languages: { "hi-IN": "/" }, types: { "application/rss+xml": "/feed.xml" } },
};

/**
 * Homepage. Heading outline (SEO): one H1 (site name) → an H2 per block
 * (breaking, top stories, latest, special, each category, all sections,
 * video) → H3 per story card.
 *
 * Breaking: stories flagged "Breaking". Lead: editor's "Lead story" pick.
 * Top stories: "Top story" flags, topped up with the newest stories.
 * Every top-level category gets its own block (admins can hide one under
 * Admin → Homepage), and "सभी सेक्शन" links to every category + sub-category.
 */
export default async function HomePage() {
  const [leadPick, featured, latest, breaking, special, sections, trending, videos, settings, categories] = await Promise.all([
    getFlagged("is_lead", 1),
    getFlagged("is_featured", 6),
    getLatest(20),
    getFlagged("is_breaking", 6),
    getFlagged("is_special", 4),
    getHomeSections(5),
    getMostViewed(6),
    getVideos(8),
    getSettings(),
    getCategories(),
  ]);

  if (latest.length === 0) return <EmptyState />;

  // Lead: editor's pick → newest top story → newest story.
  const lead = leadPick[0] ?? featured[0] ?? latest[0];
  const used = new Set([lead.id]);
  const breakingList = take(breaking, used, 4);
  const secondary = take(uniq([...featured, ...latest]), used, 4);
  const latestList = take(latest, used, 8);

  return (
    <div className="space-y-10">
      <JsonLd data={[organizationSchema(settings), websiteSchema(settings)]} />
      <h1 className="sr-only">{settings.site_name} – ताज़ा हिंदी खबरें, ब्रेकिंग न्यूज़</h1>

      {breakingList.length > 0 && <BreakingBlock articles={breakingList} />}

      {/* Lead + secondary */}
      <section aria-labelledby="top-h" className="grid gap-6 lg:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]">
        <h2 id="top-h" className="sr-only">प्रमुख खबरें</h2>
        <div className="space-y-5">
          <div className="-mx-4 sm:mx-0">
            {/* The LCP image: preloaded with high priority, every other image lazy-loads. */}
            <OverlayCard article={lead} preload large as="h3" />
          </div>
          {/* phones: compact rows · tablet/desktop: card grid (same markup) */}
          <ul className="grid gap-4 sm:grid-cols-2 sm:gap-5 xl:grid-cols-4">
            {secondary.map((a) => (
              <li key={a.id} className="border-b border-line pb-4 last:border-0 sm:border-0 sm:pb-0">
                <StackCard article={a} />
              </li>
            ))}
          </ul>
        </div>

        <aside className="rounded-lg bg-surface p-4 shadow-sm" aria-labelledby="latest-h">
          <div className="mb-1 flex items-center justify-between">
            <h2 id="latest-h" className="flex items-center gap-2 text-xl font-extrabold">
              <span className="size-2.5 animate-pulse rounded-full bg-brand motion-reduce:animate-none" aria-hidden />
              ताज़ा खबरें
            </h2>
            <Link href="/latest" className="text-sm font-semibold text-brand hover:underline">सभी →</Link>
          </div>
          <ol className="divide-y divide-line">
            {latestList.map((a, i) => (
              <li key={a.id}><NumberedItem article={a} n={i + 1} /></li>
            ))}
          </ol>
        </aside>
      </section>

      <Ad slot="home_top" className="h-[100px] sm:h-[90px]" />

      {special.length > 0 && (
        <section className="-mx-4 bg-gradient-to-br from-brand-dark to-[#3a0a0a] p-5 text-white sm:mx-0 sm:rounded-xl sm:p-6">
          <h2 className="mb-5 text-2xl font-extrabold">
            {settings.site_name} <span className="text-accent">स्पेशल</span>
          </h2>
          <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
            {special.map((a) => (
              <div key={a.id} className="[&_h3]:text-white [&_time]:text-white/70">
                <GridCard article={a} />
              </div>
            ))}
          </div>
        </section>
      )}

      <div className="grid gap-8 lg:grid-cols-[minmax(0,1fr)_320px]">
        <div className="space-y-10">
          {sections.map(({ category, articles }, i) => (
            <div key={category.id} className="space-y-10">
              <CategoryBlock title={category.name} slug={category.slug} color={category.color} articles={articles} />
              {i === 1 && <Ad slot="home_inline" className="h-[250px] lg:hidden" />}
            </div>
          ))}
        </div>

        <aside className="space-y-6 lg:sticky lg:top-14 lg:self-start">
          {trending.length > 0 && (
            <div className="rounded-lg bg-surface p-4 shadow-sm">
              <SectionHeader title="ट्रेंडिंग" href="/trending" />
              <ol className="-mt-2 divide-y divide-line">
                {trending.map((a, i) => (
                  <li key={a.id}><NumberedItem article={a} n={i + 1} /></li>
                ))}
              </ol>
            </div>
          )}
          <Ad slot="home_sidebar" className="hidden h-[600px] lg:grid" />
          {settings.whatsapp_url && (
            <a href={settings.whatsapp_url} target="_blank" rel="noopener noreferrer" className="flex items-center gap-3 rounded-lg bg-[#15803d] p-4 font-bold text-white">
              <WhatsappIcon width={32} height={32} />
              <span>ताज़ा खबरों के लिए<br />हमारा WhatsApp चैनल जॉइन करें</span>
            </a>
          )}
        </aside>
      </div>

      <AllSections categories={categories} />

      {videos.length > 0 && (
        <section className="-mx-4 bg-[#151515] p-5 text-white sm:mx-0 sm:rounded-xl sm:p-6">
          <div className="mb-5 flex items-center justify-between">
            <h2 className="text-2xl font-extrabold">वीडियो</h2>
            <Link href="/video" className="text-sm font-semibold text-accent hover:underline">और देखें →</Link>
          </div>
          <div className="no-scrollbar -mx-1 flex snap-x gap-4 overflow-x-auto px-1">
            {videos.map((v) => (
              <Link key={v.id} href={videoPath(v.slug)} className="group w-64 shrink-0 snap-start sm:w-72">
                <div className="relative aspect-video overflow-hidden rounded-md">
                  <Image src={`https://i.ytimg.com/vi/${v.youtube_id}/hqdefault.jpg`} alt={v.title} fill sizes="288px" className="object-cover transition group-hover:scale-105" />
                  <span className="absolute inset-0 grid place-items-center bg-black/25">
                    <span className="grid size-12 place-items-center rounded-full bg-brand"><PlayIcon width={22} height={22} /></span>
                  </span>
                </div>
                {v.show_name && <p className="mt-2 text-xs font-bold uppercase text-accent">{v.show_name}</p>}
                <h3 className="line-clamp-2 font-semibold">{v.title}</h3>
              </Link>
            ))}
          </div>
        </section>
      )}
    </div>
  );
}

function CategoryBlock({ title, slug, color, articles }: { title: string; slug: string; color: string; articles: ArticleCard[] }) {
  const [lead, ...rest] = articles;
  return (
    <section>
      <SectionHeader title={title} href={categoryPath(slug)} color={color} />
      <div className="grid gap-5 md:grid-cols-2">
        <GridCard article={lead} showExcerpt />
        <ul className="space-y-4">
          {rest.map((a) => (
            <li key={a.id}><ListCard article={a} /></li>
          ))}
        </ul>
      </div>
    </section>
  );
}

/** Important breaking stories, text-only so it costs nothing to load. */
function BreakingBlock({ articles }: { articles: ArticleCard[] }) {
  return (
    <section aria-labelledby="breaking-h" className="-mx-4 border-y-2 border-brand bg-surface px-4 py-3 sm:mx-0 sm:rounded-lg sm:border-2">
      <h2 id="breaking-h" className="flex items-center gap-2 text-lg font-extrabold text-brand">
        <span className="size-2.5 animate-pulse rounded-full bg-brand motion-reduce:animate-none" aria-hidden />
        ब्रेकिंग न्यूज़
      </h2>
      <ul className="mt-1 grid gap-x-6 sm:grid-cols-2">
        {articles.map((a) => (
          <li key={a.id} className="border-b border-line last:border-0 sm:[&:nth-last-child(2):nth-child(odd)]:border-0">
            <Link href={articlePath(a)} className="group block py-2.5">
              <h3 className="line-clamp-2 font-bold leading-snug group-hover:text-brand">{a.title}</h3>
              <time dateTime={a.published_at ?? undefined} className="text-xs text-muted">{formatDateTime(a.published_at)}</time>
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}

/** Internal links from the homepage to every category and sub-category. */
function AllSections({ categories }: { categories: Category[] }) {
  const tops = categories.filter((c) => !c.parent_id);
  if (tops.length === 0) return null;
  return (
    <nav aria-labelledby="sections-h" className="rounded-lg bg-surface p-5 shadow-sm">
      <h2 id="sections-h" className="mb-4 text-xl font-extrabold">सभी सेक्शन</h2>
      <ul className="grid grid-cols-2 gap-x-6 gap-y-4 sm:grid-cols-3 lg:grid-cols-5">
        {tops.map((c) => {
          const subs = categories.filter((s) => s.parent_id === c.id);
          return (
            <li key={c.id}>
              <h3>
                <Link href={categoryPath(c.slug)} className="inline-flex min-h-8 items-center gap-2 font-bold hover:text-brand">
                  <span className="h-4 w-1 rounded-full" style={{ backgroundColor: c.color }} aria-hidden />
                  {c.name}
                </Link>
              </h3>
              {subs.length > 0 && (
                <ul className="ml-3 mt-1 space-y-1 text-sm text-muted">
                  {subs.map((s) => (
                    <li key={s.id}>
                      <Link href={categoryPath({ slug: s.slug, parent: { slug: c.slug } })} className="hover:text-brand">
                        {s.name}
                      </Link>
                    </li>
                  ))}
                </ul>
              )}
            </li>
          );
        })}
      </ul>
    </nav>
  );
}

function uniq(list: ArticleCard[]) {
  const seen = new Set<string>();
  return list.filter((a) => (seen.has(a.id) ? false : (seen.add(a.id), true)));
}

/** First `n` items not already shown elsewhere on the page. */
function take(list: ArticleCard[], used: Set<string>, n: number) {
  const out = list.filter((a) => !used.has(a.id)).slice(0, n);
  out.forEach((a) => used.add(a.id));
  return out;
}

function EmptyState() {
  return (
    <div className="mx-auto max-w-xl rounded-xl bg-surface p-10 text-center shadow-sm">
      <h1 className="text-2xl font-extrabold">अभी कोई खबर नहीं है</h1>
      <p className="mt-3 text-muted">
        <Link href="/admin" className="font-semibold text-brand underline">एडमिन पैनल</Link> से पहली खबर प्रकाशित करें।
      </p>
    </div>
  );
}
