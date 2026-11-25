import Image from "next/image";
import Link from "next/link";
import type { ArticleCard as Card } from "@/lib/types";
import { articlePath, canOptimize, cn, formatDate } from "@/lib/utils";

export function Cover({
  article,
  sizes,
  priority,
  className,
}: {
  article: Card;
  sizes: string;
  priority?: boolean;
  className?: string;
}) {
  return (
    <div className={cn("relative overflow-hidden bg-line", className)}>
      {article.cover_image_url ? (
        <Image
          src={article.cover_image_url}
          alt={article.title}
          fill
          sizes={sizes}
          priority={priority}
          unoptimized={!canOptimize(article.cover_image_url)}
          className="object-cover transition duration-500 group-hover:scale-[1.04]"
        />
      ) : (
        <div
          className="absolute inset-0 grid place-items-center text-2xl font-extrabold text-white/90"
          style={{ background: `linear-gradient(135deg, ${article.category?.color ?? "#c62828"}, #222)` }}
        >
          {article.category?.name ?? "खबर"}
        </div>
      )}
    </div>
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

/** Large image with headline over a gradient. */
export function OverlayCard({ article, priority, large }: { article: Card; priority?: boolean; large?: boolean }) {
  return (
    <Link href={href(article)} className="group relative block overflow-hidden rounded-lg">
      <Cover
        article={article}
        priority={priority}
        sizes={large ? "(min-width: 1024px) 840px, 100vw" : "(min-width: 1024px) 420px, 100vw"}
        className={large ? "aspect-[16/10] sm:aspect-[16/9]" : "aspect-[16/10]"}
      />
      <div className="absolute inset-0 bg-gradient-to-t from-black/90 via-black/30 to-transparent" />
      <div className="absolute inset-x-0 bottom-0 p-4 sm:p-5">
        <CategoryTag article={article} />
        <h2 className={cn("mt-2 font-extrabold leading-snug text-white group-hover:underline", large ? "text-2xl sm:text-3xl" : "text-lg")}>
          {article.title}
        </h2>
        {large && article.excerpt && <p className="mt-2 line-clamp-2 hidden text-white/85 sm:block">{article.excerpt}</p>}
        <time className="mt-2 block text-xs text-white/75">{formatDate(article.published_at)}</time>
      </div>
    </Link>
  );
}

/** Image on top, headline below. */
export function GridCard({ article, showExcerpt }: { article: Card; showExcerpt?: boolean }) {
  return (
    <Link href={href(article)} className="group block">
      <Cover article={article} sizes="(min-width: 1024px) 300px, 50vw" className="aspect-video rounded-md" />
      <div className="pt-2.5">
        <CategoryTag article={article} />
        <h3 className="mt-1.5 line-clamp-3 font-bold leading-snug group-hover:text-brand">{article.title}</h3>
        {showExcerpt && article.excerpt && <p className="mt-1 line-clamp-2 text-sm text-muted">{article.excerpt}</p>}
        <time className="mt-1 block text-xs text-muted">{formatDate(article.published_at)}</time>
      </div>
    </Link>
  );
}

/** Small thumbnail left, headline right. */
export function ListCard({ article }: { article: Card }) {
  return (
    <Link href={href(article)} className="group flex gap-3">
      <Cover article={article} sizes="120px" className="aspect-[4/3] w-28 shrink-0 rounded sm:w-32" />
      <div className="min-w-0">
        <h3 className="line-clamp-3 text-[15px] font-bold leading-snug group-hover:text-brand">{article.title}</h3>
        <time className="mt-1 block text-xs text-muted">{formatDate(article.published_at)}</time>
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
        <Link href={href} className="text-sm font-semibold text-brand hover:underline">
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
