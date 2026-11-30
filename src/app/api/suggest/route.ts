import { connection } from "next/server";
import { suggestHeadlines } from "@/lib/data";
import { hit, ipFrom } from "@/lib/rate-limit";
import { articlePath } from "@/lib/utils";

/** GET /api/suggest?q=… → [{ title, href }] for the search box. */
export async function GET(request: Request) {
  await connection();
  // Typing fires a request per keystroke (debounced); 60/min per visitor is generous.
  const limit = hit(`suggest:${ipFrom(request.headers)}`, 60, 60_000);
  if (!limit.ok) {
    return Response.json([], { status: 429, headers: { "Retry-After": String(limit.retryAfter) } });
  }
  const q = (new URL(request.url).searchParams.get("q") ?? "").slice(0, 100);
  const rows = await suggestHeadlines(q);
  return Response.json(
    rows.map((r) => ({ title: r.title, href: articlePath(r) })),
    // Fresh for a minute, then served stale for up to 5 more while the CDN/browser refetches in the background.
    { headers: { "Cache-Control": "public, max-age=60, stale-while-revalidate=300" } },
  );
}
