import Link from "next/link";
import { getLatest } from "@/lib/data";
import { ListCard } from "./Cards";
import { SearchBox } from "./SearchBox";

/** Friendly 404: explain, offer search, show the latest stories. */
export async function NotFoundContent() {
  const latest = await getLatest(6);
  return (
    <div className="mx-auto max-w-3xl py-6">
      <div className="text-center">
        <p className="text-6xl font-extrabold text-brand sm:text-7xl">404</p>
        <h1 className="mt-3 text-2xl font-extrabold">यह पेज नहीं मिला</h1>
        <p className="mt-2 text-muted">हो सकता है खबर हटा दी गई हो या लिंक गलत हो। नीचे खोजें या ताज़ा खबरें पढ़ें।</p>
      </div>
      <form action="/search" role="search" className="mx-auto mt-6 max-w-xl">
        <SearchBox />
      </form>
      <div className="mt-6 flex justify-center">
        <Link href="/" className="inline-flex min-h-11 items-center rounded-full bg-brand px-6 font-bold text-white">
          होम पेज पर जाएँ
        </Link>
      </div>
      {latest.length > 0 && (
        <section className="mt-10">
          <h2 className="mb-4 text-xl font-extrabold">ताज़ा खबरें</h2>
          <ul className="grid gap-5 sm:grid-cols-2">
            {latest.map((a) => (
              <li key={a.id}><ListCard article={a} /></li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}
