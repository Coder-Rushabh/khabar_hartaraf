import type { Metadata } from "next";
import { Suspense } from "react";
import { searchArticles } from "@/lib/data";
import { ListCard } from "@/components/site/Cards";
import { SearchIcon } from "@/components/site/icons";

export const metadata: Metadata = { title: "खोजें", robots: { index: false } };

export default function SearchPage(props: PageProps<"/search">) {
  return (
    <div className="mx-auto max-w-3xl">
      <h1 className="text-3xl font-extrabold">खबरें खोजें</h1>
      <Suspense fallback={<SearchForm defaultValue="" />}>
        <Results searchParams={props.searchParams} />
      </Suspense>
    </div>
  );
}

function SearchForm({ defaultValue }: { defaultValue: string }) {
  return (
    <form action="/search" className="mt-4 flex overflow-hidden rounded-full border border-line bg-surface shadow-sm">
      <input
        name="q"
        defaultValue={defaultValue}
        placeholder="जैसे: चुनाव, क्रिकेट, मौसम…"
        aria-label="खोज शब्द"
        className="flex-1 bg-transparent px-5 py-3 outline-none"
      />
      <button className="flex items-center gap-2 bg-brand px-5 font-bold text-white">
        <SearchIcon /> खोजें
      </button>
    </form>
  );
}

async function Results({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const sp = await searchParams;
  const q = (Array.isArray(sp.q) ? sp.q[0] : sp.q)?.trim() ?? "";
  const results = q ? await searchArticles(q) : [];
  return (
    <>
      <SearchForm defaultValue={q} />
      {q && (
        <p className="mt-6 text-sm text-muted">
          “{q}” के लिए {results.length} परिणाम
        </p>
      )}
      <ul className="mt-4 space-y-5">
        {results.map((a) => (
          <li key={a.id} className="rounded-lg bg-surface p-3 shadow-sm">
            <ListCard article={a} />
          </li>
        ))}
      </ul>
    </>
  );
}
