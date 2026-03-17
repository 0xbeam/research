import { syncState, getFullState } from "@/db/widgets";
import { gateRequest } from "@/lib/api-auth";

export async function GET(request: Request) {
  const denied = gateRequest(request);
  if (denied) return denied;

  const state = getFullState();
  return Response.json(state);
}

export async function POST(request: Request) {
  const denied = gateRequest(request);
  if (denied) return denied;

  const body = await request.json();
  const { dashboards, widgets } = body as {
    dashboards: Array<{ id: string; title: string; widgetIds: string[]; createdAt: number }>;
    widgets: Array<{
      id: string;
      title: string;
      description: string;
      code: string | null;
      files?: Record<string, string>;
      layout: unknown;
      messages: unknown[];
    }>;
  };

  syncState({ dashboards: dashboards ?? [], widgets: widgets ?? [] });
  return Response.json({ ok: true });
}
