import Link from "next/link";

export default function NotFound() {
  return (
    <div className="grid min-h-[60vh] place-items-center px-4 text-center">
      <div>
        <p className="text-7xl font-extrabold text-brand">404</p>
        <h1 className="mt-3 text-2xl font-extrabold">यह पेज नहीं मिला</h1>
        <p className="mt-2 text-muted">हो सकता है खबर हटा दी गई हो या लिंक गलत हो।</p>
        <Link href="/" className="mt-6 inline-block rounded-full bg-brand px-6 py-2.5 font-bold text-white">
          होम पेज पर जाएँ
        </Link>
      </div>
    </div>
  );
}
