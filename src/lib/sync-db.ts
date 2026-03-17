import { useWindowStore } from "@/store/window-store";

let syncTimeout: ReturnType<typeof setTimeout> | null = null;

export function scheduleSyncToServer() {
  if (syncTimeout) clearTimeout(syncTimeout);
  syncTimeout = setTimeout(() => {
    const { dashboards, windows } = useWindowStore.getState();
    fetch("/api/sync", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        dashboards: dashboards.map((d) => ({
          id: d.id,
          title: d.title,
          widgetIds: d.windowIds,
          createdAt: d.createdAt,
        })),
        widgets: windows.map((w) => ({
          id: w.id,
          title: w.title,
          description: w.description,
          code: w.code,
          layout: w.layout,
          messages: w.messages,
        })),
      }),
    }).catch(() => {});
  }, 2000);
}

export function syncWindowToDb() {
  scheduleSyncToServer();
}

export function deleteWindowFromDb(widgetId: string) {
  fetch("/api/widgets", {
    method: "DELETE",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ id: widgetId }),
  }).catch(() => {});
  scheduleSyncToServer();
}
