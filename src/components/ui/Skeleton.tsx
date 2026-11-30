import { cn } from "@/lib/utils";

/** One grey shape with a soft sweep. Sizes come from className. */
export function Sk({ className }: { className?: string }) {
  return <div aria-hidden className={cn("skeleton", className)} />;
}

/** Screen-reader text for every skeleton screen. */
function Busy({ label }: { label: string }) {
  return (
    <span role="status" className="sr-only">
      {label}
    </span>
  );
}

function CardSk() {
  return (
    <div className="flex gap-3 sm:flex-col sm:gap-0">
      <Sk className="aspect-[4/3] w-28 shrink-0 sm:aspect-video sm:w-full" />
      <div className="flex-1 space-y-2 sm:pt-3">
        <Sk className="hidden h-4 w-16 sm:block" />
        <Sk className="h-4 w-full" />
        <Sk className="h-4 w-4/5" />
        <Sk className="h-3 w-24" />
      </div>
    </div>
  );
}

/** Home, sections, topics, search: lead story + card grid + sidebar list. */
export function ListingSkeleton({ title = true }: { title?: boolean }) {
  return (
    <div>
      <Busy label="खबरें लोड हो रही हैं…" />
      {title && (
        <div className="mb-5 space-y-2 border-l-4 border-line pl-4">
          <Sk className="h-8 w-48" />
          <Sk className="h-4 w-72 max-w-full" />
        </div>
      )}
      <div className="grid gap-8 lg:grid-cols-[minmax(0,1fr)_300px]">
        <div>
          <Sk className="mb-6 aspect-[16/10] w-full rounded-lg sm:aspect-[16/9]" />
          <div className="grid gap-5 sm:grid-cols-2 xl:grid-cols-3">
            {Array.from({ length: 6 }, (_, i) => (
              <CardSk key={i} />
            ))}
          </div>
        </div>
        <div className="hidden space-y-4 rounded-lg bg-surface p-4 lg:block">
          <Sk className="h-6 w-32" />
          {Array.from({ length: 6 }, (_, i) => (
            <div key={i} className="flex gap-3">
              <Sk className="h-6 w-6 shrink-0" />
              <div className="flex-1 space-y-1.5">
                <Sk className="h-4 w-full" />
                <Sk className="h-4 w-2/3" />
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

/** A story: breadcrumb, headline, byline, cover, paragraphs + sidebar. */
export function ArticleSkeleton() {
  return (
    <div className="grid gap-8 lg:grid-cols-[minmax(0,1fr)_320px]">
      <Busy label="खबर लोड हो रही है…" />
      <div className="min-w-0 sm:rounded-lg sm:bg-surface sm:p-7 sm:shadow-sm">
        <Sk className="mb-4 h-4 w-40" />
        <Sk className="h-8 w-full" />
        <Sk className="mt-2 h-8 w-3/4" />
        <Sk className="mt-4 h-5 w-full" />
        <div className="mt-4 flex items-center gap-3 border-y border-line py-3">
          <Sk className="size-11 shrink-0 rounded-full" />
          <div className="flex-1 space-y-1.5">
            <Sk className="h-4 w-32" />
            <Sk className="h-3 w-52" />
          </div>
        </div>
        <Sk className="-mx-4 mt-5 aspect-video rounded-none sm:mx-0 sm:rounded-lg" />
        <div className="mt-6 space-y-3">
          {["w-full", "w-full", "w-11/12", "w-full", "w-4/5", "w-full", "w-2/3"].map((w, i) => (
            <Sk key={i} className={cn("h-5", w)} />
          ))}
        </div>
      </div>
      <div className="hidden space-y-6 lg:block">
        <Sk className="h-[250px] w-full rounded-lg" />
        <div className="space-y-3 rounded-lg bg-surface p-4">
          {Array.from({ length: 5 }, (_, i) => (
            <Sk key={i} className="h-4 w-full" />
          ))}
        </div>
      </div>
    </div>
  );
}

/** Admin pages: heading + a table. */
export function AdminSkeleton() {
  return (
    <div className="max-w-6xl">
      <span role="status" className="sr-only">Loading…</span>
      <Sk className="h-8 w-56" />
      <Sk className="mt-2 h-4 w-96 max-w-full" />
      <div className="mt-6 overflow-hidden rounded-lg border border-line bg-surface">
        {Array.from({ length: 8 }, (_, i) => (
          <div key={i} className="flex items-center gap-4 border-t border-line px-4 py-3 first:border-t-0">
            <Sk className="h-10 w-16 shrink-0" />
            <div className="flex-1 space-y-1.5">
              <Sk className="h-4 w-3/4" />
              <Sk className="h-3 w-1/3" />
            </div>
            <Sk className="hidden h-6 w-20 sm:block" />
          </div>
        ))}
      </div>
    </div>
  );
}
