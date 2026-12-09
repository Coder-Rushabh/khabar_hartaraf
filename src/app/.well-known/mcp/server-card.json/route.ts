import { MCP_INSTRUCTIONS, MCP_PROTOCOL_VERSION, MCP_SERVER_INFO, TOOLS } from "@/lib/agent-tools";
import { SITE_URL } from "@/lib/supabase/env";

/**
 * MCP Server Card (SEP-1649): lets clients discover the MCP server at /api/mcp
 * without connecting first. Static, so it is prerendered at build time.
 */
export function GET() {
  const endpoint = `${SITE_URL}/api/mcp`;
  const card = {
    $schema: "https://static.modelcontextprotocol.io/schemas/mcp-server-card/v1.json",
    version: "1.0",
    protocolVersion: MCP_PROTOCOL_VERSION,
    name: MCP_SERVER_INFO.name,
    title: MCP_SERVER_INFO.title,
    serverInfo: MCP_SERVER_INFO,
    description: MCP_INSTRUCTIONS,
    websiteUrl: SITE_URL,
    iconUrl: `${SITE_URL}/icon.png`,
    documentationUrl: `${SITE_URL}/llms.txt`,
    endpoint,
    transport: { type: "streamable-http", endpoint, url: endpoint },
    remotes: [{ type: "streamable-http", url: endpoint }],
    capabilities: { tools: { listChanged: false } },
    authentication: { required: false, schemes: [] },
    instructions: MCP_INSTRUCTIONS,
    tools: TOOLS,
    resources: [],
    prompts: [],
  };
  return Response.json(card, {
    headers: {
      "Access-Control-Allow-Origin": "*",
      "Cache-Control": "public, max-age=3600",
    },
  });
}
