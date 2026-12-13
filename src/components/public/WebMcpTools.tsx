"use client";

import { useRouter } from "next/navigation";
import { useEffect } from "react";

type ModelContext = { registerTool: (tool: Record<string, unknown>) => unknown; unregisterTool?: (name: string) => unknown };

/** WebMCP: tools for in-browser AI agents (navigator.modelContext), where the browser supports it. */
export function WebMcpTools({ locale }: { locale: string }) {
  const router = useRouter();
  useEffect(() => {
    const mc = (navigator as Navigator & { modelContext?: ModelContext }).modelContext;
    if (!mc?.registerTool) return;
    const go = (path: string) => {
      router.push(`/${locale}${path}`);
      return { content: [{ type: "text", text: `Opening ${path || "/"}` }] };
    };
    const tools = [
      {
        name: "search_trips",
        description: "Search Egypt Nilevia tours, excursions, Nile cruises and articles by keyword.",
        inputSchema: { type: "object", properties: { query: { type: "string", description: "What to search for, e.g. Luxor or snorkelling" } }, required: ["query"] },
        execute: ({ query }: { query: string }) => go(`/search?q=${encodeURIComponent(query)}`),
      },
      {
        name: "open_page",
        description: "Open a main section of the Egypt Nilevia website.",
        inputSchema: {
          type: "object",
          properties: {
            page: {
              type: "string",
              enum: ["tours", "excursions", "nile-cruises", "premium-transfers", "destinations", "tailor-made-tours", "contact", "faq", "about"],
            },
          },
          required: ["page"],
        },
        execute: ({ page }: { page: string }) => go(`/${page}`),
      },
    ];
    for (const t of tools) {
      try {
        mc.registerTool(t);
      } catch {}
    }
    return () => {
      for (const t of tools) {
        try {
          mc.unregisterTool?.(t.name);
        } catch {}
      }
    };
  }, [locale, router]);
  return null;
}
