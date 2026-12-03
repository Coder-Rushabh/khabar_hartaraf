import type { Metadata } from "next";
import { pageMetadata } from "@/lib/seo";
import { getMostViewed } from "@/lib/data";
import { ListCard } from "@/components/site/Cards";
import { PageTitle } from "@/components/site/StoryList";

export const metadata: Metadata = pageMetadata({
  title: "ट्रेंडिंग खबरें",
  description: "हाल में सबसे ज़्यादा पढ़ी गई खबरें।",
  path: "/trending",
});

export default async function TrendingPage() {
  const items = await getMostViewed(30, 7);
  return (
    <div className="mx-auto max-w-4xl">
      <PageTitle title="ट्रेंडिंग" subtitle="हाल में सबसे ज़्यादा पढ़ी गई खबरें" />
      {items.length === 0 ? (
        <p className="rounded-lg bg-surface p-8 text-center text-muted">अभी कोई खबर नहीं है।</p>
      ) : (
        <ol className="space-y-4">
          {items.map((a, i) => (
            <li key={a.id} className="flex items-start gap-4 border-b border-line pb-4 last:border-0">
              <span className="w-8 shrink-0 text-3xl font-extrabold leading-none text-brand/70">{i + 1}</span>
              <div className="min-w-0 flex-1">
                <ListCard article={a} />
              </div>
            </li>
          ))}
        </ol>
      )}
    </div>
  );
}
