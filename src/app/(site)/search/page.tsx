import type { Metadata } from "next";
import { Suspense } from "react";
import { getCategories, searchArticles, type SearchFilters } from "@/lib/data";
import { ListCard } from "@/components/site/Cards";
import { SearchBox } from "@/components/site/SearchBox";

// Search result pages are never indexed (developer brief).
export const metadata: Metadata = { title: "खोजें", robots: { index: false, follow: true } };

const RANGES: Record<NonNullable<SearchFilters["range"]>, string> = {
  day: "पिछले 24 घंटे",
  week: "पिछला हफ़्ता",
  month: "पिछला महीना",
  year: "पिछला साल",
};

export default function SearchPage(props: PageProps<"/search">) {
  return (
    <div className="mx-auto max-w-3xl">
      <h1 className="text-2xl font-extrabold sm:text-3xl">खबरें खोजें</h1>
      <Suspense fallback={<div className="mt-4 h-12 animate-pulse rounded-full bg-surface" />}>
        <Results searchParams={props.searchParams} />
      </Suspense>
    </div>
  );
}

async function Results({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const sp = await searchParams;
  const one = (k: string) => (Array.isArray(sp[k]) ? sp[k]![0] : (sp[k] as string | undefined))?.trim() ?? "";
  const q = one("q");
  const category = one("category");
  const range = (one("range") in RANGES ? one("range") : "") as SearchFilters["range"] | "";
  const [results, categories] = await Promise.all([
    q ? searchArticles(q, { category: category || undefined, range: range || undefined }) : Promise.resolve([]),
    getCategories(),
  ]);
  const select = "min-h-11 rounded-full border border-line bg-surface px-4 text-sm";

  return (
    <>
      <form
        action="/search"
        role="search"
        className="mt-4 space-y-3"
        // WebMCP declarative tool: in-browser agents can fill and submit this form.
        toolname="search_site"
        tooldescription="Search Khabar Hartaraf Hindi news articles by keyword, optionally filtered by section and time range."
      >
        <SearchBox defaultValue={q} autoFocus={!q} />
        <div className="flex flex-wrap gap-2">
          <select name="category" defaultValue={category} aria-label="सेक्शन" toolparamdescription="Section slug to search within (empty for all sections)." className={select}>
            <option value="">सभी सेक्शन</option>
            {categories.map((c) => (
              <option key={c.id} value={c.slug}>{c.parent_id ? `— ${c.name}` : c.name}</option>
            ))}
          </select>
          <select name="range" defaultValue={range} aria-label="समय" toolparamdescription="Time window: day, week, month or year (empty for any time)." className={select}>
            <option value="">कभी भी</option>
            {Object.entries(RANGES).map(([k, v]) => (
              <option key={k} value={k}>{v}</option>
            ))}
          </select>
          <button className="min-h-11 rounded-full border border-brand px-5 text-sm font-semibold text-brand">फ़िल्टर लगाएँ</button>
        </div>
      </form>

      {q && (
        <p className="mt-6 text-sm text-muted" aria-live="polite">
          “{q}” के लिए {results.length} परिणाम
        </p>
      )}
      <ul className="mt-4 space-y-4">
        {results.map((a) => (
          <li key={a.id} className="border-b border-line pb-4 last:border-0">
            <ListCard article={a} />
          </li>
        ))}
      </ul>
      {q && results.length === 0 && (
        <p className="mt-4 rounded-lg bg-surface p-6 text-center text-muted">कोई खबर नहीं मिली। दूसरे शब्दों से खोजें।</p>
      )}
    </>
  );
}
