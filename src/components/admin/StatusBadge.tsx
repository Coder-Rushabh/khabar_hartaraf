const STYLES: Record<string, [string, string]> = {
  draft: ["Draft", "bg-zinc-500/15 text-zinc-700 dark:text-zinc-300"],
  review: ["In review", "bg-amber-500/15 text-amber-700 dark:text-amber-300"],
  scheduled: ["Scheduled", "bg-blue-500/15 text-blue-700 dark:text-blue-300"],
  published: ["Published", "bg-green-500/15 text-green-700 dark:text-green-400"],
  unpublished: ["Unpublished", "bg-red-500/15 text-red-700 dark:text-red-400"],
};

/** Status pill. A scheduled story whose time has passed is shown as published. */
export function StatusBadge({ status, publishedAt }: { status: string; publishedAt?: string | null }) {
  const live = status === "scheduled" && publishedAt && new Date(publishedAt).getTime() <= Date.now();
  const [label, cls] = STYLES[live ? "published" : status] ?? STYLES.draft;
  return <span className={`shrink-0 rounded-full px-2.5 py-0.5 text-xs font-bold ${cls}`}>{label}</span>;
}

export const STATUS_OPTIONS = [
  ["draft", "Draft"],
  ["review", "In review"],
  ["scheduled", "Scheduled"],
  ["published", "Published"],
  ["unpublished", "Unpublished"],
] as const;
