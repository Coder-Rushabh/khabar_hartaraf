import { toIST } from "@/lib/schema";
import { formatDate, formatDateTime } from "@/lib/utils";

/**
 * A date readers see, as <time datetime="2026-12-10T09:30:00+05:30">. The
 * machine-readable value is in IST, matching the article's JSON-LD and
 * sitemaps, so search engines and readers agree on the day. Renders nothing
 * without a date (drafts, missing values) rather than an empty <time>.
 */
export function DateTime({
  iso,
  withTime = false,
  className,
}: {
  iso: string | null | undefined;
  /** Show the hour and minute too (article bylines, update and correction notes). */
  withTime?: boolean;
  className?: string;
}) {
  const value = toIST(iso);
  if (!value) return null;
  return (
    <time dateTime={value} className={className}>
      {withTime ? formatDateTime(iso) : formatDate(iso)}
    </time>
  );
}
