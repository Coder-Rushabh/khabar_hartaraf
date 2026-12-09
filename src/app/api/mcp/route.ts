import { connection } from "next/server";
import { MCP_INSTRUCTIONS, MCP_PROTOCOL_VERSION, MCP_SERVER_INFO, TOOLS, ToolInputError, runTool } from "@/lib/agent-tools";
import { hit, ipFrom } from "@/lib/rate-limit";

/**
 * POST /api/mcp: a stateless, read-only MCP server (Streamable HTTP transport,
 * JSON responses, no sessions). Tools are defined in lib/agent-tools.ts.
 */

const SUPPORTED_VERSIONS = ["2025-11-25", MCP_PROTOCOL_VERSION, "2025-03-26"];

const CORS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "POST, GET, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type, Accept, Mcp-Protocol-Version, Mcp-Session-Id",
  "Access-Control-Expose-Headers": "Mcp-Protocol-Version",
};

type Id = string | number | null;
type RpcRequest = { jsonrpc?: string; id?: Id; method?: unknown; params?: Record<string, unknown> };

const ok = (id: Id, result: unknown) => ({ jsonrpc: "2.0", id, result });
const fail = (id: Id, code: number, message: string) => ({ jsonrpc: "2.0", id, error: { code, message } });
const json = (body: unknown, status = 200, extra: Record<string, string> = {}) =>
  Response.json(body, { status, headers: { ...CORS, "Cache-Control": "no-store", ...extra } });

async function handle(msg: RpcRequest): Promise<object | null> {
  const id = msg.id ?? null;
  const isNotification = msg.id === undefined;
  if (msg.jsonrpc !== "2.0" || typeof msg.method !== "string") {
    return isNotification ? null : fail(id, -32600, "Invalid Request");
  }
  if (isNotification) return null; // notifications/initialized, notifications/cancelled, …

  switch (msg.method) {
    case "initialize": {
      const asked = msg.params?.protocolVersion;
      return ok(id, {
        protocolVersion: typeof asked === "string" && SUPPORTED_VERSIONS.includes(asked) ? asked : MCP_PROTOCOL_VERSION,
        capabilities: { tools: { listChanged: false } },
        serverInfo: MCP_SERVER_INFO,
        instructions: MCP_INSTRUCTIONS,
      });
    }
    case "ping":
      return ok(id, {});
    case "tools/list":
      return ok(id, { tools: TOOLS });
    case "tools/call": {
      const name = msg.params?.name;
      const args = msg.params?.arguments;
      if (typeof name !== "string") return fail(id, -32602, "params.name is required");
      try {
        const data = await runTool(name, args && typeof args === "object" ? (args as Record<string, unknown>) : {});
        return ok(id, { content: [{ type: "text", text: JSON.stringify(data) }], structuredContent: data, isError: false });
      } catch (e) {
        if (e instanceof ToolInputError) {
          return TOOLS.some((t) => t.name === name)
            ? ok(id, { content: [{ type: "text", text: e.message }], isError: true })
            : fail(id, -32602, e.message);
        }
        return ok(id, { content: [{ type: "text", text: "The news service is temporarily unavailable." }], isError: true });
      }
    }
    default:
      return fail(id, -32601, `Method not found: ${msg.method}`);
  }
}

export async function POST(request: Request) {
  await connection();
  const limit = hit(`mcp:${ipFrom(request.headers)}`, 60, 60_000);
  if (!limit.ok) {
    return json(fail(null, -32000, "Too many requests"), 429, { "Retry-After": String(limit.retryAfter) });
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return json(fail(null, -32700, "Parse error"), 400);
  }

  const batch = Array.isArray(body);
  const msgs = (batch ? (body as unknown[]) : [body]).slice(0, 20) as RpcRequest[];
  if (msgs.length === 0) return json(fail(null, -32600, "Invalid Request"), 400);
  const replies = (await Promise.all(msgs.map((m) => handle(m && typeof m === "object" ? m : {})))).filter(Boolean);

  if (replies.length === 0) return new Response(null, { status: 202, headers: CORS });
  return json(batch ? replies : replies[0], 200, { "Mcp-Protocol-Version": MCP_PROTOCOL_VERSION });
}

/** No server-initiated stream: this server never sends requests or notifications. */
export function GET() {
  return new Response("Method Not Allowed. POST JSON-RPC messages to this endpoint.", {
    status: 405,
    headers: { ...CORS, Allow: "POST, OPTIONS" },
  });
}

export function DELETE() {
  return new Response(null, { status: 405, headers: { ...CORS, Allow: "POST, OPTIONS" } });
}

export function OPTIONS() {
  return new Response(null, { status: 204, headers: CORS });
}
