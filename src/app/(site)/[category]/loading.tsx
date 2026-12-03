import { ListingSkeleton } from "@/components/ui/Skeleton";

/**
 * Shown instantly on navigation while a section page streams in (it reads ?page=).
 * Deliberately not at the (site) root: there it also wrapped the homepage, whose
 * prerendered HTML then started with "खबरें लोड हो रही हैं…" and kept the real
 * stories in a hidden block until JavaScript ran.
 */
export default function Loading() {
  return <ListingSkeleton />;
}
