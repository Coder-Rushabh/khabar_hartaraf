import "server-only";
import { getCategories, getLatest, searchArticles, type SearchFilters } from "./data";
import { SITE_URL } from "./supabase/env";
import type { ArticleCard } from "./types";
import { articlePath, categoryPath } from "./utils";

/**
 * Read-only tools for AI agents. Served over MCP at /api/mcp (see that route),
 * advertised in /.well-known/mcp/server-card.json, and registered in the browser
 * with WebMCP (components/site/WebMcpTools.tsx), which calls /api/mcp.
 */

export const MCP_PROTOCOL_VERSION = "2025-06-18";
export const MCP_SERVER_INFO = { name: "khabar-hartaraf", title: "Khabar Hartaraf (खबर हरतरफ) News", version: "1.0.0" };
export const MCP_INSTRUCTIONS =
  "Hindi-language (hi-IN) news from khabarhartaraf.in. Use search_news to find stories on a subject, " +
  "get_latest_news for the newest stories, and list_sections for section slugs to filter by. " +
  "All results link to the full article on the website.";

const RANGES = ["day", "week", "month", "year"] as const;

export type ToolDef = {
  name: string;
  title: string;
  description: string;
  inputSchema: { type: "object"; properties: Record<string, unknown>; required?: string[]; additionalProperties?: boolean };
  annotations: { readOnlyHint: true; openWorldHint: false };
};

const RO = { readOnlyHint: true, openWorldHint: false } as const;

export const TOOLS: ToolDef[] = [
  {
    name: "search_news",
    title: "Search news",
    description:
      "Search published Khabar Hartaraf articles by keyword (Hindi or English) in headlines and summaries. Newest first, up to 30 results.",
    inputSchema: {
      type: "object",
      properties: {
        query: { type: "string", minLength: 1, maxLength: 80, description: "Words to search for, e.g. \"चुनाव\" or \"cricket\"." },
        section: { type: "string", description: "Optional section slug from list_sections, e.g. \"politics\"." },
        range: { type: "string", enum: [...RANGES], description: "Optional: only stories from the last day, week, month or year." },
        limit: { type: "integer", minimum: 1, maximum: 30, description: "Maximum results (default 10)." },
      },
      required: ["query"],
      additionalProperties: false,
    },
    annotations: RO,
  },
  {
    name: "get_latest_news",
    title: "Latest news",
    description: "Get the newest published Khabar Hartaraf articles, newest first.",
    inputSchema: {
      type: "object",
      properties: { limit: { type: "integer", minimum: 1, maximum: 30, description: "How many stories (default 10)." } },
      additionalProperties: false,
    },
    annotations: RO,
  },
  {
    name: "list_sections",
    title: "List sections",
    description: "List the site's news sections (categories) with their slugs and URLs.",
    inputSchema: { type: "object", properties: {}, additionalProperties: false },
    annotations: RO,
  },
];

export class ToolInputError extends Error {}

const str = (v: unknown, max: number) => (typeof v === "string" ? v.trim().slice(0, max) : "");
function limitOf(v: unknown) {
  const n = typeof v === "number" ? Math.floor(v) : typeof v === "string" ? parseInt(v, 10) : NaN;
  return Number.isFinite(n) ? Math.min(30, Math.max(1, n)) : 10;
}

function story(a: ArticleCard) {
  return {
    title: a.title,
    url: `${SITE_URL}${articlePath(a)}`,
    summary: a.excerpt ?? undefined,
    section: a.category?.name ?? undefined,
    published_at: a.published_at ?? undefined,
  };
}

/** Run a tool; returns plain JSON-able data. Throws ToolInputError for bad input or unknown tools. */
export async function runTool(name: string, args: Record<string, unknown> = {}): Promise<unknown> {
  switch (name) {
    case "search_news": {
      const query = str(args.query, 80);
      if (!query) throw new ToolInputError("query is required");
      const range = str(args.range, 10);
      const filters: SearchFilters = {
        category: str(args.section, 80) || undefined,
        range: (RANGES as readonly string[]).includes(range) ? (range as SearchFilters["range"]) : undefined,
      };
      const rows = await searchArticles(query, filters);
      return { query, results: rows.slice(0, limitOf(args.limit)).map(story) };
    }
    case "get_latest_news": {
      const rows = await getLatest(limitOf(args.limit));
      return { results: rows.map(story) };
    }
    case "list_sections": {
      const cats = await getCategories();
      const bySlug = new Map(cats.map((c) => [c.id, c]));
      return {
        sections: cats.map((c) => {
          const parent = c.parent_id ? bySlug.get(c.parent_id) : undefined;
          return {
            name: c.name,
            slug: c.slug,
            parent: parent?.slug,
            url: `${SITE_URL}${categoryPath({ slug: c.slug, parent: parent ? { slug: parent.slug } : null })}`,
          };
        }),
      };
    }
    default:
      throw new ToolInputError(`Unknown tool: ${name}`);
  }
}
