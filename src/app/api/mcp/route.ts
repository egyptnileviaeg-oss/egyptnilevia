import { siteUrl } from "@/lib/seo";
import { readLlmsIndex } from "@/server/modules/public/queries";

/**
 * Minimal read-only MCP server (Streamable HTTP, JSON responses, no sessions) for AI agents:
 * search published tours/excursions and list destinations. No personal data is exposed.
 */
const PROTOCOL = "2025-06-18";
const TOOLS = [
  {
    name: "search_trips",
    description:
      "Search Egypt Nilevia tours and excursions by keyword (place, activity or sight). Returns titles, summaries and page links.",
    inputSchema: { type: "object", properties: { query: { type: "string" } }, required: ["query"] },
    annotations: { readOnlyHint: true },
  },
  {
    name: "list_destinations",
    description: "List the destinations Egypt Nilevia operates in, with page links.",
    inputSchema: { type: "object", properties: {} },
    annotations: { readOnlyHint: true },
  },
];
const cors = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "content-type, mcp-protocol-version, accept",
};
type Rpc = {
  jsonrpc?: string;
  id?: string | number | null;
  method?: string;
  params?: { name?: string; arguments?: Record<string, unknown> };
};

async function handle(m: Rpc) {
  const ok = (result: unknown) => ({ jsonrpc: "2.0", id: m.id ?? null, result });
  const err = (code: number, message: string) => ({
    jsonrpc: "2.0",
    id: m.id ?? null,
    error: { code, message },
  });
  switch (m.method) {
    case "initialize":
      return ok({
        protocolVersion: PROTOCOL,
        capabilities: { tools: { listChanged: false } },
        serverInfo: { name: "egypt-nilevia", version: "1.0.0" },
      });
    case "ping":
      return ok({});
    case "tools/list":
      return ok({ tools: TOOLS });
    case "tools/call": {
      const { products, destinations } = await readLlmsIndex();
      const u = (p: string) => siteUrl(`/en${p}`);
      if (m.params?.name === "list_destinations")
        return ok({
          content: [
            {
              type: "text",
              text: destinations.map((d) => `${d.name}: ${u(`/destinations/${d.slug}`)}`).join("\n"),
            },
          ],
        });
      if (m.params?.name === "search_trips") {
        const q = String(m.params.arguments?.query ?? "")
          .toLowerCase()
          .trim()
          .slice(0, 100);
        const words = q.split(/\s+/).filter(Boolean);
        const hits = products
          .filter((p) => words.every((w) => `${p.title} ${p.summary ?? ""}`.toLowerCase().includes(w)))
          .slice(0, 20)
          .map(
            (p) =>
              `${p.title}\n${p.summary ?? ""}\n${u(`/${p.product.type === "TOUR" ? "tours" : "excursions"}/${p.slug}`)}`,
          );
        return ok({
          content: [
            {
              type: "text",
              text: hits.length
                ? hits.join("\n\n")
                : "No trips matched. Try a place name such as Luxor or Hurghada.",
            },
          ],
        });
      }
      return err(-32602, "Unknown tool");
    }
    default:
      return m.id === undefined ? null : err(-32601, "Method not found");
  }
}

export async function POST(req: Request) {
  const body = (await req.json().catch(() => null)) as Rpc | Rpc[] | null;
  if (!body)
    return Response.json(
      { jsonrpc: "2.0", id: null, error: { code: -32700, message: "Parse error" } },
      { status: 400, headers: cors },
    );
  const out = (await Promise.all((Array.isArray(body) ? body : [body]).map(handle))).filter(Boolean);
  if (!out.length) return new Response(null, { status: 202, headers: cors });
  return Response.json(Array.isArray(body) ? out : out[0], { headers: cors });
}

export function GET() {
  return new Response("Method Not Allowed", { status: 405, headers: { ...cors, Allow: "POST" } });
}

export function OPTIONS() {
  return new Response(null, {
    status: 204,
    headers: { ...cors, "Access-Control-Allow-Methods": "POST, OPTIONS" },
  });
}
