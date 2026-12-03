import { ListingSkeleton } from "@/components/ui/Skeleton";

/** Shown instantly on navigation while a section, topic or search page streams in. */
export default function Loading() {
  return <ListingSkeleton />;
}
