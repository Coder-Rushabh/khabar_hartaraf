import type { Metadata } from "next";
import { pageMetadata } from "@/lib/seo";
import Link from "next/link";
import { getCategories } from "@/lib/data";
import { TRUST_PAGES } from "@/lib/trust-pages";
import { PageTitle } from "@/components/site/StoryList";
import { categoryPath } from "@/lib/utils";

export const metadata: Metadata = pageMetadata({
  title: "साइटमैप",
  description: "खबर हरतरफ के सभी सेक्शन और पेज।",
  path: "/sitemap",
});

/** Human-readable sitemap (the XML one for search engines is /sitemap.xml). */
export default async function HtmlSitemap() {
  const categories = await getCategories();
  const top = categories.filter((c) => !c.parent_id);
  const link = "inline-block py-1.5 hover:text-brand";

  return (
    <div className="mx-auto max-w-5xl">
      <PageTitle title="साइटमैप" />
      <div className="grid gap-10 sm:grid-cols-2 lg:grid-cols-3">
        <section>
          <h2 className="mb-3 text-lg font-bold">सेक्शन</h2>
          <ul>
            {top.map((c) => (
              <li key={c.id}>
                <Link href={categoryPath(c.slug)} className={`${link} font-semibold`}>{c.name}</Link>
                <ul className="ml-4 border-l border-line pl-3">
                  {categories
                    .filter((s) => s.parent_id === c.id)
                    .map((s) => (
                      <li key={s.id}>
                        <Link href={categoryPath({ slug: s.slug, parent: { slug: c.slug } })} className={`${link} text-sm`}>{s.name}</Link>
                      </li>
                    ))}
                </ul>
              </li>
            ))}
          </ul>
        </section>
        <section>
          <h2 className="mb-3 text-lg font-bold">खबरें</h2>
          <ul>
            <li><Link href="/" className={link}>होम</Link></li>
            <li><Link href="/latest" className={link}>ताज़ा खबरें</Link></li>
            <li><Link href="/trending" className={link}>ट्रेंडिंग</Link></li>
            <li><Link href="/video" className={link}>वीडियो</Link></li>
            <li><Link href="/search" className={link}>खोजें</Link></li>
            <li><a href="/feed.xml" className={link}>RSS फ़ीड</a></li>
          </ul>
        </section>
        <section>
          <h2 className="mb-3 text-lg font-bold">जानकारी</h2>
          <ul>
            {Object.entries(TRUST_PAGES).map(([slug, p]) => (
              <li key={slug}><Link href={`/${slug}`} className={link}>{p.title}</Link></li>
            ))}
          </ul>
        </section>
      </div>
    </div>
  );
}
