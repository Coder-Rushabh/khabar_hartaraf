import { ArticleSkeleton } from "@/components/ui/Skeleton";

/** Shown instantly when a story is opened, until its content streams in. */
export default function Loading() {
  return <ArticleSkeleton />;
}
