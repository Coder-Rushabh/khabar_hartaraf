"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";

/**
 * WebMCP (https://webmachinelearning.github.io/webmcp/): on page load, registers the
 * site's read-only news tools with an in-browser agent via navigator.modelContext.
 * The news tools run on the server through the MCP endpoint (/api/mcp), so the
 * browser and remote MCP clients see identical tools; open_page navigates this tab.
 * Does nothing in browsers without WebMCP.
 */

type ToolResult = { content: { type: "text"; text: string }[]; isError?: boolean };
type WebMcpTool = {
  name: string;
  title?: string;
  description: string;
  inputSchema: object;
  annotations?: { readOnlyHint?: boolean };
  execute: (input: Record<string, unknown>) => Promise<ToolResult>;
};
type ModelContext = {
  registerTool: (tool: WebMcpTool, options?: { signal?: AbortSignal }) => unknown;
  unregisterTool?: (name: string) => void;
};

const text = (t: string, isError = false): ToolResult => ({ content: [{ type: "text", text: t }], isError });

let rpcId = 0;
async function callServer(name: string, args: Record<string, unknown>): Promise<ToolResult> {
  try {
    const res = await fetch("/api/mcp", {
      method: "POST",
      headers: { "Content-Type": "application/json", Accept: "application/json, text/event-stream" },
      body: JSON.stringify({ jsonrpc: "2.0", id: ++rpcId, method: "tools/call", params: { name, arguments: args } }),
    });
    const body = await res.json();
    if (body.error) return text(String(body.error.message ?? "Request failed"), true);
    return { content: body.result.content, isError: body.result.isError };
  } catch {
    return text("Could not reach the news service. Try again.", true);
  }
}

const NEWS_TOOLS: Omit<WebMcpTool, "execute">[] = [
  {
    name: "search_news",
    title: "Search news",
    description:
      "Search published Khabar Hartaraf (खबर हरतरफ) Hindi news articles by keyword in headlines and summaries. Returns titles, URLs, summaries and dates, newest first.",
    inputSchema: {
      type: "object",
      properties: {
        query: { type: "string", description: "Words to search for (Hindi or English)." },
        section: { type: "string", description: "Optional section slug from list_sections." },
        range: { type: "string", enum: ["day", "week", "month", "year"], description: "Optional time window." },
        limit: { type: "integer", minimum: 1, maximum: 30, description: "Maximum results (default 10)." },
      },
      required: ["query"],
    },
    annotations: { readOnlyHint: true },
  },
  {
    name: "get_latest_news",
    title: "Latest news",
    description: "Get the newest published Khabar Hartaraf news articles, newest first.",
    inputSchema: {
      type: "object",
      properties: { limit: { type: "integer", minimum: 1, maximum: 30, description: "How many stories (default 10)." } },
    },
    annotations: { readOnlyHint: true },
  },
  {
    name: "list_sections",
    title: "List sections",
    description: "List the site's news sections (categories) with their slugs and URLs.",
    inputSchema: { type: "object", properties: {} },
    annotations: { readOnlyHint: true },
  },
];

export function WebMcpTools() {
  const router = useRouter();

  useEffect(() => {
    const mc = (navigator as Navigator & { modelContext?: ModelContext }).modelContext;
    if (!mc?.registerTool) return;

    const tools: WebMcpTool[] = [
      ...NEWS_TOOLS.map((t) => ({ ...t, execute: (input: Record<string, unknown>) => callServer(t.name, input ?? {}) })),
      {
        name: "open_page",
        title: "Open page",
        description:
          "Open a page of this website in the current tab, e.g. an article URL returned by search_news or a section URL from list_sections.",
        inputSchema: {
          type: "object",
          properties: { url: { type: "string", description: "Absolute URL on this site, or a path such as /latest." } },
          required: ["url"],
        },
        execute: async ({ url }) => {
          try {
            const target = new URL(String(url ?? ""), location.origin);
            const sameSite = target.hostname.replace(/^www\./, "") === location.hostname.replace(/^www\./, "");
            if (!sameSite || !/^https?:$/.test(target.protocol)) return text("Only pages on this website can be opened.", true);
            router.push(target.pathname + target.search + target.hash);
            return text(`Opening ${target.pathname}`);
          } catch {
            return text("Invalid URL.", true);
          }
        },
      },
    ];

    const controller = new AbortController();
    const handles: unknown[] = [];
    for (const tool of tools) {
      try {
        handles.push(mc.registerTool(tool, { signal: controller.signal }));
      } catch {
        /* already registered (e.g. React dev double-mount) or unsupported shape */
      }
    }
    return () => {
      controller.abort();
      for (const h of handles) (h as { unregister?: () => void } | undefined)?.unregister?.();
      for (const tool of tools) {
        try {
          mc.unregisterTool?.(tool.name);
        } catch {
          /* already gone */
        }
      }
    };
  }, [router]);

  return null;
}
