import Image from "next/image";
import Link from "next/link";
import type { ArticleCard as Card } from "@/lib/types";
import { articlePath, canOptimize, cn, formatDate } from "@/lib/utils";

/**
 * Card image. `sizes` must describe the real rendered width at each breakpoint
 * so phones get a sharp image without downloading a desktop-sized one
 * (next/image builds the srcset, serves AVIF/WebP and lazy-loads off-screen
 * images). `preload` only for the single above-the-fold image (LCP) on a page.
 *
 * While the image loads, its blurred 16px preview (cover_blur) fills the box.
 * data-vt-cover lets CoverMorph turn the tapped image into the story's cover.
 */
export function Cover({
  article,
  sizes,
  preload,
  className,
}: {
  article: Card;
  sizes: string;
  preload?: boolean;
  className?: string;
}) {
  return (
    <div data-vt-cover className={cn("relative overflow-hidden bg-line", className)}>
      {article.cover_image_url ? (
        <AvifPicture srcset={article.cover_avif} sizes={sizes}>
        <Image
          src={article.cover_image_url}
          alt={article.title}
          fill
          sizes={sizes}
          placeholder={article.cover_blur ? "blur" : "empty"}
          blurDataURL={article.cover_blur ?? undefined}
          // Next 16: for the LCP image use eager + high priority (not `preload`).
          loading={preload ? "eager" : undefined}
          fetchPriority={preload ? "high" : undefined}
          unoptimized={!canOptimize(article.cover_image_url)}
          className="object-cover transition duration-500 group-hover:scale-[1.04]"
        />
        </AvifPicture>
      ) : (
        <div
          className="absolute inset-0 grid place-items-center text-2xl font-extrabold text-white/90"
          style={{ background: `linear-gradient(135deg, ${article.category?.color ?? "#D7141A"}, #222)` }}
        >
          {article.category?.name ?? "खबर"}
        </div>
      )}
    </div>
  );
}

/**
 * Serves the pre-made AVIF copies (Admin → Media library → AVIF converter)
 * straight from storage when the image has them; the browser falls back to the
 * <img> inside (next/image: optimizer-served AVIF/WebP of the original) when it
 * can't show AVIF. Without stored copies it renders the image unchanged.
 */
export function AvifPicture({ srcset, sizes, children }: { srcset?: string | null; sizes: string; children: React.ReactNode }) {
  if (!srcset) return <>{children}</>;
  return (
    <picture>
      <source type="image/avif" srcSet={srcset} sizes={sizes} />
      {children}
    </picture>
  );
}

export function CategoryTag({ article, className }: { article: Card; className?: string }) {
  if (!article.category) return null;
  return (
    <span
      className={cn("inline-block rounded-sm px-2 py-0.5 text-xs font-bold text-white", className)}
      style={{ backgroundColor: article.category.color }}
    >
      {article.category.name}
    </span>
  );
}

const href = (a: Card) => articlePath(a);

/**
 * "पूरी खबर पढ़ें" (Read Full Article) call-to-action under every preview.
 * Rendered inside the card's single <Link>, so the whole card and the button go
 * to the article page (no nested or duplicate links).
 */
export function ReadFull({ variant = "button", className }: { variant?: "button" | "link" | "light"; className?: string }) {
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1 text-sm font-bold transition",
        variant === "link" && "text-brand group-hover:underline",
        variant === "button" && "min-h-9 rounded-full bg-brand px-4 text-white group-hover:bg-brand-dark",
        variant === "light" && "min-h-9 rounded-full bg-white px-4 text-brand group-hover:bg-accent group-hover:text-black",
        className,
      )}
    >
      पूरी खबर पढ़ें <span aria-hidden>→</span>
    </span>
  );
}

/** Large image with headline over a gradient. */
export function OverlayCard({
  article,
  preload,
  large,
  as: Heading = "h2",
}: {
  article: Card;
  preload?: boolean;
  large?: boolean;
  /** Heading level for the headline, to fit the page's H1 → H2 → H3 outline. */
  as?: "h2" | "h3";
}) {
  return (
    <Link href={href(article)} className="group relative block overflow-hidden rounded-lg">
      <Cover
        article={article}
        preload={preload}
        sizes={large ? "(min-width: 1600px) 1000px, (min-width: 1024px) 64vw, 100vw" : "(min-width: 1024px) 420px, 100vw"}
        className={large ? "aspect-[16/10] sm:aspect-[16/9]" : "aspect-[16/10]"}
      />
      <div className="absolute inset-0 bg-gradient-to-t from-black/90 via-black/30 to-transparent" />
      <div className="absolute inset-x-0 bottom-0 p-4 sm:p-5">
        <CategoryTag article={article} />
        <Heading className={cn("mt-2 font-extrabold leading-snug text-white group-hover:underline", large ? "text-2xl sm:text-3xl" : "text-lg")}>
          {article.title}
        </Heading>
        {large && article.excerpt && <p className="mt-2 line-clamp-2 hidden text-white/85 sm:block">{article.excerpt}</p>}
        <div className="mt-3 flex items-center justify-between gap-3">
          <time dateTime={article.published_at ?? undefined} className="text-xs text-white/75">{formatDate(article.published_at)}</time>
          <ReadFull variant="light" />
        </div>
      </div>
    </Link>
  );
}

/** Image on top, then headline, short summary and "पूरी खबर पढ़ें". */
export function GridCard({
  article,
  showExcerpt = true,
  tone = "light",
}: {
  article: Card;
  showExcerpt?: boolean;
  /** "dark" = on a dark / brand-red panel (e.g. the homepage "स्पेशल" block). */
  tone?: "light" | "dark";
}) {
  const dark = tone === "dark";
  return (
    <Link href={href(article)} className="group flex h-full flex-col">
      {/* 1 column on phones, 2 on tablets, up to 4 on desktop */}
      <Cover article={article} sizes="(min-width: 1280px) 400px, (min-width: 640px) 50vw, 100vw" className="aspect-video rounded-md" />
      <div className="flex flex-1 flex-col pt-2.5">
        {/* White outline keeps a red/dark category colour visible on the red panel */}
        <CategoryTag article={article} className={cn("self-start", dark && "ring-1 ring-white/80")} />
        <h3 className={cn("mt-1.5 line-clamp-3 font-bold leading-snug", dark ? "text-white group-hover:text-accent" : "group-hover:text-brand")}>
          {article.title}
        </h3>
        {showExcerpt && article.excerpt && (
          <p className={cn("mt-1 line-clamp-2 text-sm", dark ? "text-white/85" : "text-muted")}>{article.excerpt}</p>
        )}
        <time dateTime={article.published_at ?? undefined} className={cn("mt-1 block text-xs", dark ? "text-white/80" : "text-muted")}>
          {formatDate(article.published_at)}
        </time>
        {/* mt-auto lines the buttons up across a row of cards */}
        <div className="mt-auto pt-3">
          <ReadFull variant={dark ? "light" : "button"} />
        </div>
      </div>
    </Link>
  );
}

/** Small thumbnail left; headline, short summary and "पूरी खबर पढ़ें" right. */
export function ListCard({ article }: { article: Card }) {
  return (
    <Link href={href(article)} className="group flex gap-3">
      <Cover article={article} sizes="128px" className="aspect-[4/3] w-28 shrink-0 rounded sm:w-32" />
      <div className="min-w-0">
        <h3 className="line-clamp-3 text-[15px] font-bold leading-snug group-hover:text-brand">{article.title}</h3>
        {article.excerpt && <p className="mt-0.5 line-clamp-1 text-sm text-muted sm:line-clamp-2">{article.excerpt}</p>}
        <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-0.5">
          <time dateTime={article.published_at ?? undefined} className="text-xs text-muted">{formatDate(article.published_at)}</time>
          <ReadFull variant="link" className="text-xs" />
        </div>
      </div>
    </Link>
  );
}

/**
 * Thumbnail-left row on phones, image-on-top card from `sm` up. One element in
 * the HTML for both layouts (no duplicate headings/links for search engines).
 */
export function StackCard({ article }: { article: Card }) {
  return (
    <Link href={href(article)} className="group flex h-full gap-3 sm:flex-col sm:gap-0">
      <Cover
        article={article}
        sizes="(min-width: 1280px) 300px, (min-width: 640px) 50vw, 128px"
        className="aspect-[4/3] w-28 shrink-0 rounded sm:aspect-video sm:w-full sm:rounded-md"
      />
      <div className="flex min-w-0 flex-1 flex-col sm:pt-2.5">
        <CategoryTag article={article} className="hidden self-start sm:inline-block" />
        <h3 className="line-clamp-3 text-[15px] font-bold leading-snug group-hover:text-brand sm:mt-1.5 sm:text-base">{article.title}</h3>
        {article.excerpt && <p className="mt-0.5 line-clamp-1 text-sm text-muted sm:mt-1 sm:line-clamp-2">{article.excerpt}</p>}
        <time dateTime={article.published_at ?? undefined} className="mt-1 block text-xs text-muted">{formatDate(article.published_at)}</time>
        {/* phones: compact text link · tablet/desktop: button lined up at the card bottom */}
        <ReadFull variant="link" className="mt-1 self-start text-xs sm:hidden" />
        <div className="mt-auto hidden pt-3 sm:block">
          <ReadFull />
        </div>
      </div>
    </Link>
  );
}

/** Numbered headline (latest / most read lists). */
export function NumberedItem({ article, n }: { article: Card; n: number }) {
  return (
    <Link href={href(article)} className="group flex gap-3 py-3">
      <span className="w-7 shrink-0 text-2xl font-extrabold leading-none text-brand/70">{n}</span>
      <span className="line-clamp-3 font-semibold leading-snug group-hover:text-brand">{article.title}</span>
    </Link>
  );
}

export function SectionHeader({ title, href, color }: { title: string; href?: string; color?: string }) {
  return (
    <div className="mb-4 flex items-center justify-between border-b-2 border-line">
      <h2
        className="-mb-0.5 border-b-2 pb-1.5 text-xl font-extrabold"
        style={{ borderColor: color ?? "var(--brand)" }}
      >
        {title}
      </h2>
      {href && (
        <Link href={href} className="hit-slop text-sm font-semibold text-brand hover:underline">
          और देखें →
        </Link>
      )}
    </div>
  );
}

export function AdSlot({ label = "विज्ञापन", className }: { label?: string; className?: string }) {
  return (
    <div className={cn("grid place-items-center rounded-md border border-dashed border-line bg-surface text-xs text-muted", className)}>
      {label}
    </div>
  );
}
