import type { Metadata } from "next";
import { pageMetadata, truncateWords } from "@/lib/seo";
import Image from "next/image";
import { notFound } from "next/navigation";
import { getArticlesByAuthor, getAuthorBySlug } from "@/lib/data";
import { Pagination } from "@/components/site/Pagination";
import { StoryList } from "@/components/site/StoryList";
import { SITE_URL } from "@/lib/supabase/env";
import { personSchema } from "@/lib/schema";
import { authorPath, canOptimize, safeDecode } from "@/lib/utils";

/** /author/<slug>, and ?page=N (served by p/[n] via the proxy rewrite). */
export async function authorMetadata(rawSlug: string, page: number): Promise<Metadata> {
  const author = await getAuthorBySlug(safeDecode(rawSlug));
  if (!author) return { title: "लेखक नहीं मिला" };
  return pageMetadata({
    title: `${author.full_name} – लेखक${page > 1 ? ` – पेज ${page}` : ""}`,
    description: truncateWords(author.bio || `${author.full_name} की सभी खबरें।`, 160),
    path: authorPath(author.slug) + (page > 1 ? `?page=${page}` : ""),
  });
}

export async function AuthorListing({ rawSlug, page }: { rawSlug: string; page: number }) {
  const author = await getAuthorBySlug(safeDecode(rawSlug));
  if (!author) notFound();
  const data = await getArticlesByAuthor(author.id, page);
  if (page > data.pages) notFound();

  // Google's recommended shape for author pages: ProfilePage whose mainEntity is the Person.
  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "ProfilePage",
    url: `${SITE_URL}${authorPath(author.slug)}`,
    mainEntity: personSchema(author),
  };

  return (
    <div>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd).replace(/</g, "\\u003c") }} />
      <header className="mb-8 flex items-center gap-5 sm:rounded-lg sm:bg-surface sm:p-6 sm:shadow-sm">
        {author.avatar_url ? (
          <Image
            src={author.avatar_url}
            alt={author.full_name ?? ""}
            width={96}
            height={96}
            unoptimized={!canOptimize(author.avatar_url)}
            className="size-20 shrink-0 rounded-full object-cover sm:size-24"
          />
        ) : (
          <span className="grid size-20 shrink-0 place-items-center rounded-full bg-brand text-3xl font-bold text-white sm:size-24">
            {author.full_name?.charAt(0)}
          </span>
        )}
        <div>
          <p className="text-sm font-semibold text-brand">लेखक</p>
          <h1 className="text-2xl font-extrabold sm:text-3xl">{author.full_name}</h1>
          {author.bio && <p className="mt-1 max-w-2xl text-muted">{author.bio}</p>}
        </div>
      </header>
      <StoryList items={data.items} empty="इस लेखक की अभी कोई खबर नहीं है।" />
      <Pagination basePath={authorPath(author.slug)} page={page} pages={data.pages} />
    </div>
  );
}
