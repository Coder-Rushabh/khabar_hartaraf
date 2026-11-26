"use client";

import Link from "next/link";
import { useEffect } from "react";

/** Friendly 500 page inside the normal site layout. */
export default function SiteError({ error, unstable_retry }: { error: Error & { digest?: string }; unstable_retry: () => void }) {
  useEffect(() => {
    console.error(error);
  }, [error]);

  return (
    <div className="mx-auto max-w-xl py-12 text-center">
      <p className="text-6xl font-extrabold text-brand">500</p>
      <h1 className="mt-3 text-2xl font-extrabold">कुछ गड़बड़ हो गई</h1>
      <p className="mt-2 text-muted">यह पेज अभी लोड नहीं हो सका। थोड़ी देर बाद फिर कोशिश करें।</p>
      <div className="mt-6 flex flex-wrap justify-center gap-3">
        <button onClick={() => unstable_retry()} className="min-h-11 rounded-full bg-brand px-6 font-bold text-white">
          फिर से कोशिश करें
        </button>
        <Link href="/" className="inline-flex min-h-11 items-center rounded-full border border-line px-6 font-bold">
          होम पेज
        </Link>
      </div>
      {error.digest && <p className="mt-6 text-xs text-muted">Error ID: {error.digest}</p>}
    </div>
  );
}
