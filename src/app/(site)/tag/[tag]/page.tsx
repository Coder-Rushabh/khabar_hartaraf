import type { Metadata } from "next";
import { Suspense } from "react";
import { getByTag, getLatest } from "@/lib/data";
import { GridCard } from "@/components/site/Cards";
import { safeDecode } from "@/lib/utils";

export async function generateStaticParams() {
  const latest = await getLatest(1);
  return [{ tag: latest[0]?.category?.slug ?? "news" }];
}

export async function generateMetadata({ params }: PageProps<"/tag/[tag]">): Promise<Metadata> {
  const tag = safeDecode((await params).tag);
  return { title: `#${tag} से जुड़ी खबरें`, alternates: { canonical: `/tag/${encodeURIComponent(tag)}` } };
}

export default function TagPage(props: PageProps<"/tag/[tag]">) {
  return (
    <Suspense fallback={<div className="h-96 animate-pulse rounded-lg bg-surface" />}>
      <TagContent params={props.params} />
    </Suspense>
  );
}

async function TagContent({ params }: { params: Promise<{ tag: string }> }) {
  const tag = safeDecode((await params).tag);
  const articles = await getByTag(tag);
  return (
    <div>
      <h1 className="mb-6 text-3xl font-extrabold">#{tag}</h1>
      {articles.length === 0 ? (
        <p className="rounded-lg bg-surface p-8 text-center text-muted">इस टैग से कोई खबर नहीं मिली।</p>
      ) : (
        <div className="grid gap-x-5 gap-y-8 sm:grid-cols-2 lg:grid-cols-4">
          {articles.map((a) => (
            <GridCard key={a.id} article={a} showExcerpt />
          ))}
        </div>
      )}
    </div>
  );
}
