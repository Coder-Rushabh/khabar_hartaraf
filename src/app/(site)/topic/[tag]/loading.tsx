import { ListingSkeleton } from "@/components/ui/Skeleton";

/** Shown instantly on navigation while this page streams in (it reads the URL, e.g. ?page=). */
export default function Loading() {
  return <ListingSkeleton />;
}
