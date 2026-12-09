import Link from "next/link";
import { cn } from "@/lib/utils";

/** Numbered pages (better for Google than "load more"). Page 1 = clean URL. */
export function Pagination({ basePath, page, pages }: { basePath: string; page: number; pages: number }) {
  if (pages <= 1) return null;
  const href = (p: number) => (p <= 1 ? basePath : `${basePath}?page=${p}`);
  const nums = Array.from(new Set([1, page - 1, page, page + 1, pages]))
    .filter((p) => p >= 1 && p <= pages)
    .sort((a, b) => a - b);

  const btn = "grid min-h-11 min-w-11 place-items-center rounded-full border border-line bg-surface px-3 font-semibold hover:border-brand";
  return (
    <nav className="mt-10 flex flex-wrap items-center justify-center gap-2" aria-label="पेज">
      {page > 1 && (
        <Link href={href(page - 1)} rel="prev" className={btn}>
          ← पिछला
        </Link>
      )}
      {nums.map((p, i) => (
        <span key={p} className="flex items-center gap-2">
          {i > 0 && p - nums[i - 1] > 1 && <span className="text-muted">…</span>}
          <Link
            href={href(p)}
            aria-current={p === page ? "page" : undefined}
            className={cn(btn, p === page && "border-brand bg-brand text-white hover:border-brand")}
          >
            {p}
          </Link>
        </span>
      ))}
      {page < pages && (
        <Link href={href(page + 1)} rel="next" className={btn}>
          अगला →
        </Link>
      )}
    </nav>
  );
}

export const MAX_PAGE = 500;

/**
 * Page number from the internal `/p/<n>` route segment. Public URLs stay
 * `?page=<n>`: src/proxy.ts rewrites them to `/p/<n>` so listing pages never
 * read searchParams and can be prerendered and served from the CDN.
 * Returns null for anything but 2…MAX_PAGE (page 1 is the clean URL).
 */
export function pageSegment(raw: string): number | null {
  if (!/^[1-9]\d{0,2}$/.test(raw)) return null;
  const n = Number(raw);
  return n >= 2 && n <= MAX_PAGE ? n : null;
}
