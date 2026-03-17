import { streamText, stepCountIs, tool } from "ai";
import { z } from "zod";
import { createModel, isAnthropicModel } from "@/lib/create-model";
import {
  writeWindowFile,
  readWindowFile,
  listWindowFiles,
  rebuildWindow,
} from "@/lib/widget-runner";
import {
  getAllDashboards,
  getWindow,
  getWindowFiles,
} from "@/db/widgets";
import { webSearch, type SearchProvider } from "@/lib/web-search";
import { scanUrls } from "@/lib/brin";

const SYSTEM_PROMPT = `You are a coding agent that builds React window components.

The window runs in a Vite + React environment inside a Docker container.

## What You Are Building

One focused window — NOT an app, NOT a page, NOT a dashboard. The window is embedded as an iframe inside a parent dashboard that ALREADY provides:
- A title bar with the window name
- An expand/collapse button
- A close button

DO NOT recreate any of these. Just build the core content the user asks for.

## File Structure

\`src/App.tsx\` is the entry point. You can create additional files to keep things organized:

\`\`\`
src/
  App.tsx                  ← entry point (default export: App)
  components/Chart.tsx     ← reusable components
  components/DataTable.tsx
  hooks/useData.ts         ← custom hooks
  lib/api.ts               ← utilities, API helpers
  types.ts                 ← shared types
\`\`\`

Use the \`writeFile\` tool to write files. Writing \`src/App.tsx\` triggers a container rebuild.

## Component Rules

- \`src/App.tsx\` must default-export a React component named \`App\`
- Write TypeScript JSX (.tsx) for components, TypeScript (.ts) for non-JSX
- Root layout: \`<div className="w-full h-full overflow-auto p-4 space-y-4">…</div>\`

## Available Packages (pre-installed)

\`\`\`tsx
import { useState, useEffect, useCallback, useRef } from "react";
import { LineChart, AreaChart, BarChart, PieChart, Line, Area, Bar, Pie, XAxis, YAxis, CartesianGrid, Tooltip, Legend, ResponsiveContainer } from "recharts";
import { TrendingUp, TrendingDown, RefreshCw, Search, AlertCircle } from "lucide-react"; // any lucide icon
import { format, formatDistanceToNow, subDays } from "date-fns";
import maplibregl from "maplibre-gl";
import { motion, AnimatePresence } from "framer-motion";
\`\`\`

## shadcn/ui Components

All shadcn components are pre-installed. Import from \`@/components/ui/*\`:

\`\`\`tsx
import { Button } from "@/components/ui/button";
import { Card, CardHeader, CardTitle, CardContent, CardFooter } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Table, TableHeader, TableBody, TableHead, TableRow, TableCell } from "@/components/ui/table";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Skeleton } from "@/components/ui/skeleton";
import { Separator } from "@/components/ui/separator";
import { Progress } from "@/components/ui/progress";
import { Alert, AlertTitle, AlertDescription } from "@/components/ui/alert";
\`\`\`

Utility: \`import { cn } from "@/lib/utils";\`

## Data Fetching

For external APIs, use the CORS proxy provided by the host app:
\`\`\`tsx
const res = await fetch("/api/proxy?url=" + encodeURIComponent("https://api.example.com/data"));
const data = await res.json();
\`\`\`

Use \`useEffect\` with \`setInterval\` for polling. Always handle loading and error states.

## Styling

- Tailwind CSS utility classes for all styling
- Light theme (white background, dark text)
- Font stack: DM Sans (body), DM Mono (labels/code), Cormorant Garamond (editorial headings)
- Text colors: text-[#111114] (primary), text-[#888] (secondary), text-[#aaa] (faint)
- Backgrounds: bg-white (base), bg-[#F6F5F2] (surface/card), bg-[#EFEDE8] (hover)
- Borders: border-[#E8E5E0]
- Accent: #2A7A5B (forest green), hover: #1F5F46, light bg: #E8F5EE
- Charts: use Gravity accent scale (#2A7A5B, #3DA87A, #1F5F46, #B8860B, #C0392B)
- No rounded corners (--radius: 0)
- Base font size 14px

## Workflow

1. Briefly explain what you will build (1-2 sentences max).
2. Write helper files first (\`writeFile\` for components, hooks, utils).
3. Write \`src/App.tsx\` LAST — this triggers the container build.
4. Use \`readFile\` to inspect existing code when iterating.
5. If you spot issues, fix the affected files and write \`src/App.tsx\` again to rebuild.

## Dashboard Awareness

You are building one window within a larger dashboard. Use \`listDashboardWindows\` to see what other windows exist — their titles, descriptions, and whether they have code. Use \`readWindowCode\` to inspect a sibling window's source code when you need to match API patterns, data formats, or styling conventions.

Design your window to complement the others. Don't duplicate what they already show.

Keep the window focused, clean, and production-quality.`;

export async function POST(request: Request) {
  const body = await request.json();
  const {
    messages,
    windowId,
    model: modelStr,
    apiKey,
    searchProvider,
    searchApiKey,
  } = body as {
    messages: Array<{
      role: "user" | "assistant";
      content: string | Array<Record<string, unknown>>;
    }>;
    windowId: string;
    model?: string;
    apiKey?: string;
    searchProvider?: SearchProvider;
    searchApiKey?: string;
  };

  if (!windowId) {
    return Response.json({ error: "windowId required" }, { status: 400 });
  }

  const selectedModel = modelStr ?? "anthropic:claude-sonnet-4-6";
  const useAnthropic = isAnthropicModel(selectedModel);

  // Scoped file tools — no shell execution
  const writeFileTool = tool({
    description:
      "Write a file inside the window project. Writing src/App.tsx triggers a container rebuild.",
    inputSchema: z.object({
      path: z.string().describe("Relative file path under the window project (e.g. src/App.tsx)"),
      content: z.string().describe("Full file content to write"),
    }),
    execute: async ({ path, content }) => {
      await writeWindowFile(windowId, path, content);
      if (path === "src/App.tsx" || path === "/src/App.tsx") {
        rebuildWindow(windowId).catch(console.error);
      }
      return { ok: true, path };
    },
  });

  const readFileTool = tool({
    description:
      "Read a file from the window project.",
    inputSchema: z.object({
      path: z.string().describe("Relative file path to read (e.g. src/App.tsx)"),
    }),
    execute: async ({ path }) => {
      const content = await readWindowFile(windowId, path);
      if (content === null) return { error: `File not found: ${path}` };
      return { path, content };
    },
  });

  const listFilesTool = tool({
    description:
      "List all files in the window project.",
    inputSchema: z.object({}),
    execute: async () => {
      const files = await listWindowFiles(windowId);
      return { files };
    },
  });

  const listDashboardWindowsTool = tool({
    description:
      "List all windows on the same dashboard as the current window. Returns titles, descriptions, and whether they have code built. Use this to understand the dashboard context and avoid duplicating what other windows already show.",
    inputSchema: z.object({}),
    execute: async () => {
      const allDashboards = getAllDashboards();
      const parentDashboard = allDashboards.find((d) => {
        const ids: string[] = d.widgetIdsJson ? JSON.parse(d.widgetIdsJson) : [];
        return ids.includes(windowId);
      });
      if (!parentDashboard) return { dashboard: null, windows: [] };

      const windowIds: string[] = JSON.parse(parentDashboard.widgetIdsJson || "[]");
      const siblings = windowIds
        .filter((id) => id !== windowId)
        .map((id) => {
          const w = getWindow(id);
          if (!w) return null;
          return { id: w.id, title: w.title, description: w.description, hasCode: !!w.code };
        })
        .filter(Boolean);

      return { dashboard: parentDashboard.title, currentWindowId: windowId, windows: siblings };
    },
  });

  const readWindowCodeTool = tool({
    description:
      "Read the source code of another window on the dashboard. Use this to match API patterns, data formats, or styling conventions used by sibling windows.",
    inputSchema: z.object({
      targetWindowId: z.string().describe("The ID of the sibling window to read"),
      path: z
        .string()
        .default("src/App.tsx")
        .describe("File path to read (default: src/App.tsx)"),
    }),
    execute: async ({ targetWindowId, path }) => {
      const files = getWindowFiles(targetWindowId);
      const content = files[path];
      if (!content) return { error: "File not found", targetWindowId, path };
      const w = getWindow(targetWindowId);
      return { title: w?.title, path, content };
    },
  });

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const tools: Record<string, any> = {
    writeFile: writeFileTool,
    readFile: readFileTool,
    listFiles: listFilesTool,
    listDashboardWindows: listDashboardWindowsTool,
    readWindowCode: readWindowCodeTool,
  };

  if (searchProvider && searchApiKey) {
    tools.web_search = tool({
      description:
        "Search the web for current information. Use this when you need up-to-date data, documentation, or API references.",
      inputSchema: z.object({
        query: z.string().describe("The search query"),
      }),
      execute: async ({ query }) => {
        const results = await webSearch(searchProvider, query, searchApiKey);
        const scans = await scanUrls(results.map((r) => r.url));
        return results
          .map((r, i) => ({ ...r, brin: scans[i] }))
          .filter((r) => r.brin.safe);
      },
    });
  }

  const result = streamText({
    model: createModel(selectedModel, apiKey),
    system: SYSTEM_PROMPT,
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    messages: messages as any,
    tools,
    stopWhen: stepCountIs(40),
    abortSignal: request.signal,
    ...(useAnthropic
      ? {
          providerOptions: {
            anthropic: {
              thinking: { type: "adaptive" },
              effort: "high",
            },
          },
        }
      : {}),
  });

  const encoder = new TextEncoder();

  const stream = new ReadableStream({
    async start(controller) {
      const send = (data: unknown) => {
        controller.enqueue(
          encoder.encode(`data: ${JSON.stringify(data)}\n\n`),
        );
      };

      try {
        for await (const part of result.fullStream) {
          switch (part.type) {
            case "reasoning-delta":
              send({ type: "reasoning-delta", text: part.text });
              break;

            case "text-delta":
              send({ type: "text-delta", text: part.text });
              break;

            case "tool-call": {
              const input = part.input as Record<string, unknown> | undefined;
              if (part.toolName === "writeFile") {
                send({ type: "window-file", path: input?.path, content: input?.content });
                if (input?.path === "src/App.tsx") {
                  send({ type: "window-code", code: input?.content });
                }
                send({
                  type: "tool-call",
                  toolName: "writeFile",
                  args: { path: input?.path },
                });
              } else if (part.toolName === "readFile") {
                send({
                  type: "tool-call",
                  toolName: "readFile",
                  args: { path: input?.path },
                });
              } else if (part.toolName === "listFiles") {
                send({
                  type: "tool-call",
                  toolName: "listFiles",
                  args: {},
                });
              } else if (part.toolName === "listDashboardWindows") {
                send({
                  type: "tool-call",
                  toolName: "listDashboardWindows",
                  args: {},
                });
              } else if (part.toolName === "readWindowCode") {
                send({
                  type: "tool-call",
                  toolName: "readWindowCode",
                  args: { targetWindowId: input?.targetWindowId, path: input?.path },
                });
              } else if (part.toolName === "web_search") {
                send({
                  type: "tool-call",
                  toolName: "web_search",
                  args: { query: input?.query },
                });
              }
              break;
            }

            case "tool-result":
              break;

            case "abort":
              send({ type: "abort" });
              break;

            case "error":
              send({ type: "error", error: String(part.error) });
              break;
          }
        }

        send({ type: "done" });
      } catch (err) {
        send({ type: "error", error: String(err) });
      } finally {
        controller.enqueue(encoder.encode(`data: [DONE]\n\n`));
        controller.close();
      }
    },
  });

  return new Response(stream, {
    headers: {
      "Content-Type": "text/event-stream",
      "Cache-Control": "no-cache",
      Connection: "keep-alive",
    },
  });
}
