import { connection } from "next/server";
import { suggestHeadlines } from "@/lib/data";
import { articlePath } from "@/lib/utils";

/** GET /api/suggest?q=… → [{ title, href }] for the search box. */
export async function GET(request: Request) {
  await connection();
  const q = new URL(request.url).searchParams.get("q") ?? "";
  const rows = await suggestHeadlines(q);
  return Response.json(
    rows.map((r) => ({ title: r.title, href: articlePath(r) })),
    { headers: { "Cache-Control": "public, max-age=60" } },
  );
}
