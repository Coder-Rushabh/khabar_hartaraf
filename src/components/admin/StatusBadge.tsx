export function StatusBadge({ status }: { status: string }) {
  return status === "published" ? (
    <span className="shrink-0 rounded-full bg-green-500/15 px-2.5 py-0.5 text-xs font-bold text-green-700 dark:text-green-400">प्रकाशित</span>
  ) : (
    <span className="shrink-0 rounded-full bg-amber-500/15 px-2.5 py-0.5 text-xs font-bold text-amber-700 dark:text-amber-300">ड्राफ़्ट</span>
  );
}
