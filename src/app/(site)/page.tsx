import Link from "next/link";
import Image from "next/image";
import {
  getFlagged,
  getHomeSections,
  getLatest,
  getMostViewed,
  getSettings,
  getVideos,
} from "@/lib/data";
import {
  AdSlot,
  GridCard,
  ListCard,
  NumberedItem,
  OverlayCard,
  SectionHeader,
} from "@/components/site/Cards";
import { PlayIcon, WhatsappIcon } from "@/components/site/icons";
import type { ArticleCard } from "@/lib/types";
import { categoryPath } from "@/lib/utils";

export default async function HomePage() {
  const [featured, latest, special, sections, mostViewed, videos, settings] = await Promise.all([
    getFlagged("is_featured", 3),
    getLatest(16),
    getFlagged("is_special", 4),
    getHomeSections(5),
    getMostViewed(6),
    getVideos(6),
    getSettings(),
  ]);

  if (latest.length === 0) return <EmptyState />;

  // Fall back to latest stories when nothing is marked as featured.
  const heroPool = uniq([...featured, ...latest]);
  const [hero, ...heroRest] = heroPool;
  const heroSide = heroRest.slice(0, 2);
  const shownIds = new Set([hero.id, ...heroSide.map((a) => a.id)]);
  const latestList = latest.filter((a) => !shownIds.has(a.id)).slice(0, 8);

  return (
    <div className="space-y-10">
      {/* Top stories + latest */}
      <section className="grid gap-6 lg:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]">
        <div className="space-y-5">
          <OverlayCard article={hero} priority large />
          <div className="grid gap-5 sm:grid-cols-2">
            {heroSide.map((a) => (
              <OverlayCard key={a.id} article={a} />
            ))}
          </div>
        </div>
        <aside className="rounded-lg bg-surface p-4 shadow-sm">
          <div className="mb-1 flex items-center gap-2">
            <span className="size-2.5 animate-pulse rounded-full bg-brand" />
            <h2 className="text-xl font-extrabold">ताज़ा खबरें</h2>
          </div>
          <ol className="divide-y divide-line">
            {latestList.map((a, i) => (
              <li key={a.id}>
                <NumberedItem article={a} n={i + 1} />
              </li>
            ))}
          </ol>
        </aside>
      </section>

      <AdSlot className="h-24" />

      {/* Special */}
      {special.length > 0 && (
        <section className="rounded-xl bg-gradient-to-br from-brand-dark to-[#3a0a0a] p-5 text-white sm:p-6">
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

      {/* Category sections + sidebar */}
      <div className="grid gap-8 lg:grid-cols-[minmax(0,1fr)_320px]">
        <div className="space-y-10">
          {sections.map(({ category, articles }) => (
            <CategoryBlock key={category.id} title={category.name} slug={category.slug} color={category.color} articles={articles} />
          ))}
        </div>

        <aside className="space-y-6 lg:sticky lg:top-14 lg:self-start">
          {mostViewed.length > 0 && (
            <div className="rounded-lg bg-surface p-4 shadow-sm">
              <SectionHeader title="सबसे ज़्यादा पढ़ी गईं" />
              <ol className="-mt-2 divide-y divide-line">
                {mostViewed.map((a, i) => (
                  <li key={a.id}>
                    <NumberedItem article={a} n={i + 1} />
                  </li>
                ))}
              </ol>
            </div>
          )}
          <AdSlot className="h-64" />
          {settings.whatsapp_url && (
            <a
              href={settings.whatsapp_url}
              target="_blank"
              rel="noopener noreferrer"
              className="flex items-center gap-3 rounded-lg bg-[#25d366] p-4 font-bold text-white"
            >
              <WhatsappIcon width={32} height={32} />
              <span>
                ताज़ा खबरों के लिए
                <br />
                हमारा WhatsApp चैनल जॉइन करें
              </span>
            </a>
          )}
        </aside>
      </div>

      {/* Videos */}
      {videos.length > 0 && (
        <section className="rounded-xl bg-[#151515] p-5 text-white sm:p-6">
          <div className="mb-5 flex items-center justify-between">
            <h2 className="text-2xl font-extrabold">टॉप शोज़</h2>
            <Link href="/videos" className="text-sm font-semibold text-accent hover:underline">
              और देखें →
            </Link>
          </div>
          <div className="no-scrollbar -mx-1 flex snap-x gap-4 overflow-x-auto px-1">
            {videos.map((v) => (
              <Link key={v.id} href={`/videos#${v.id}`} className="group w-64 shrink-0 snap-start sm:w-72">
                <div className="relative aspect-video overflow-hidden rounded-md">
                  <Image
                    src={`https://i.ytimg.com/vi/${v.youtube_id}/hqdefault.jpg`}
                    alt={v.title}
                    fill
                    sizes="288px"
                    className="object-cover transition group-hover:scale-105"
                  />
                  <span className="absolute inset-0 grid place-items-center bg-black/25">
                    <span className="grid size-12 place-items-center rounded-full bg-brand">
                      <PlayIcon width={22} height={22} />
                    </span>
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

function CategoryBlock({
  title,
  slug,
  color,
  articles,
}: {
  title: string;
  slug: string;
  color: string;
  articles: ArticleCard[];
}) {
  const [lead, ...rest] = articles;
  return (
    <section>
      <SectionHeader title={title} href={categoryPath(slug)} color={color} />
      <div className="grid gap-5 md:grid-cols-2">
        <GridCard article={lead} showExcerpt />
        <ul className="space-y-4">
          {rest.map((a) => (
            <li key={a.id}>
              <ListCard article={a} />
            </li>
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

function EmptyState() {
  return (
    <div className="mx-auto max-w-xl rounded-xl bg-surface p-10 text-center shadow-sm">
      <h1 className="text-2xl font-extrabold">अभी कोई खबर नहीं है</h1>
      <p className="mt-3 text-muted">
        Supabase कनेक्ट करें और <code>supabase/schema.sql</code> व <code>supabase/seed.sql</code> चलाएँ, या{" "}
        <Link href="/admin" className="font-semibold text-brand underline">
          एडमिन पैनल
        </Link>{" "}
        से पहली खबर प्रकाशित करें।
      </p>
    </div>
  );
}
