export function OverlapBadge({ overlap, flagged }: { overlap: number; flagged?: boolean }) {
  const pct = Math.round(overlap * 100);
  const tone = flagged ? "bg-red-500/10 text-red-600" : pct >= 8 ? "bg-amber-500/10 text-amber-700 dark:text-amber-400" : "bg-green-500/10 text-green-700 dark:text-green-400";
  return (
    <span className={`rounded px-1.5 py-0.5 font-semibold ${tone}`} title="Share of 6-word phrases that also appear in a source">
      {pct}% phrase overlap
    </span>
  );
}
