import { getAllWidgets, upsertWidget, deleteWidget } from "@/db/widgets";
import { stopWidget } from "@/lib/widget-runner";
import { gateRequest } from "@/lib/api-auth";

export async function GET(request: Request) {
  const denied = gateRequest(request);
  if (denied) return denied;

  const rows = getAllWidgets();
  return Response.json({ widgets: rows });
}

export async function POST(request: Request) {
  const denied = gateRequest(request);
  if (denied) return denied;

  const body = await request.json();
  const { id, title, description, code, files, layout, messages } = body as {
    id: string;
    title?: string;
    description?: string;
    code?: string | null;
    files?: Record<string, string>;
    layout?: unknown;
    messages?: unknown;
  };

  if (!id) {
    return Response.json({ error: "id required" }, { status: 400 });
  }

  upsertWidget({
    id,
    title,
    description,
    code,
    filesJson: files ? JSON.stringify(files) : undefined,
    layoutJson: layout ? JSON.stringify(layout) : undefined,
    messagesJson: messages ? JSON.stringify(messages) : undefined,
  });

  return Response.json({ ok: true });
}

export async function DELETE(request: Request) {
  const denied = gateRequest(request);
  if (denied) return denied;

  const { id } = (await request.json()) as { id: string };
  if (!id) {
    return Response.json({ error: "id required" }, { status: 400 });
  }

  deleteWidget(id);
  // Clean up runtime/build artifacts in the container
  stopWidget(id).catch(console.error);
  return Response.json({ ok: true });
}
