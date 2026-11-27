import Image from "next/image";
import Link from "next/link";
import { getFlagged, getHomeSections, getLatest, getMostViewed, getSettings, getVideos } from "@/lib/data";
import { GridCard, ListCard, NumberedItem, OverlayCard, SectionHeader } from "@/components/site/Cards";
import { PlayIcon, WhatsappIcon } from "@/components/site/icons";
import type { ArticleCard } from "@/lib/types";
import { categoryPath, videoPath } from "@/lib/utils";
import { Ad } from "@/components/site/Ads";
import { JsonLd, organizationSchema, websiteSchema } from "@/lib/schema";

/**
 * Homepage (developer brief): one lead story, 3–5 secondary stories, Latest and
 * Trending lists, then one block per section. The editor chooses the lead
 * ("Lead story") and secondary stories ("Top story") in the admin.
 */
export default async function HomePage() {
  const [leadPick, featured, latest, special, sections, trending, videos, settings] = await Promise.all([
    getFlagged("is_lead", 1),
    getFlagged("is_featured", 6),
    getLatest(20),
    getFlagged("is_special", 4),
    getHomeSections(5),
    getMostViewed(6),
    getVideos(8),
    getSettings(),
  ]);

  if (latest.length === 0) return <EmptyState />;

  // Lead: editor's pick → newest top story → newest story.
  const lead = leadPick[0] ?? featured[0] ?? latest[0];
  const used = new Set([lead.id]);
  const secondary = take(uniq([...featured, ...latest]), used, 4);
  const latestList = take(latest, used, 8);

  return (
    <div className="space-y-10">
      <JsonLd data={[organizationSchema(settings), websiteSchema(settings)]} />
      <h1 className="sr-only">{settings.site_name} – ताज़ा हिंदी खबरें</h1>
      {/* Lead + secondary */}
      <section aria-label="मुख्य खबरें" className="grid gap-6 lg:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]">
        <div className="space-y-5">
          <div className="-mx-4 sm:mx-0">
            <OverlayCard article={lead} priority large />
          </div>
          {/* phones: compact list · tablet/desktop: cards */}
          <ul className="space-y-4 sm:hidden">
            {secondary.map((a) => (
              <li key={a.id} className="border-b border-line pb-4 last:border-0"><ListCard article={a} /></li>
            ))}
          </ul>
          <div className="hidden gap-5 sm:grid sm:grid-cols-2 xl:grid-cols-4">
            {secondary.map((a) => (
              <GridCard key={a.id} article={a} />
            ))}
          </div>
        </div>

        <aside className="rounded-lg bg-surface p-4 shadow-sm" aria-labelledby="latest-h">
          <div className="mb-1 flex items-center justify-between">
            <h2 id="latest-h" className="flex items-center gap-2 text-xl font-extrabold">
              <span className="size-2.5 animate-pulse rounded-full bg-brand" aria-hidden />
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
            <a href={settings.whatsapp_url} target="_blank" rel="noopener noreferrer" className="flex items-center gap-3 rounded-lg bg-[#25d366] p-4 font-bold text-white">
              <WhatsappIcon width={32} height={32} />
              <span>ताज़ा खबरों के लिए<br />हमारा WhatsApp चैनल जॉइन करें</span>
            </a>
          )}
        </aside>
      </div>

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
                <p className="line-clamp-2 font-semibold">{v.title}</p>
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
