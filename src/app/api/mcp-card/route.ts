import { siteUrl } from "@/lib/seo";

/** MCP Server Card (SEP-1649), served at /.well-known/mcp/server-card.json. */
export function GET() {
  return Response.json(
    {
      $schema: "https://static.modelcontextprotocol.io/schemas/mcp-server-card/v1.json",
      name: "com.egyptnilevia/trips",
      title: "Egypt Nilevia",
      description: "Read-only search of Egypt Nilevia tours, excursions and destinations.",
      version: "1.0.0",
      websiteUrl: siteUrl("/"),
      remotes: [{ type: "streamable-http", url: siteUrl("/api/mcp") }],
      capabilities: { tools: { listChanged: false } },
      tools: [{ name: "search_trips" }, { name: "list_destinations" }],
    },
    { headers: { "Cache-Control": "public, max-age=3600", "Access-Control-Allow-Origin": "*" } },
  );
}
