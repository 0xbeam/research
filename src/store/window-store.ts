import { create } from "zustand";
import { persist } from "zustand/middleware";

export interface MessageAttachment {
  name: string;
  type: string;
  size: number;
  url: string;
}

export interface WindowMessage {
  id: string;
  role: "user" | "assistant";
  content: string;
  reasoning?: string;
  attachments?: MessageAttachment[];
}

export interface CanvasLayout {
  x: number;
  y: number;
  w: number;
  h: number;
}

export interface CanvasViewport {
  panX: number;
  panY: number;
  zoom: number;
}

export interface Window {
  id: string;
  title: string;
  description: string;
  messages: WindowMessage[];
  layout: CanvasLayout;
  code: string | null;
  files: Record<string, string>;
  iframeVersion: number;
}

export interface Dashboard {
  id: string;
  title: string;
  windowIds: string[];
  createdAt: number;
}

interface WindowStore {
  dashboards: Dashboard[];
  activeDashboardId: string | null;
  windows: Window[];
  activeWindowId: string | null;
  streamingWindowIds: string[];
  currentActions: Record<string, string>;
  reasoningStreamingIds: string[];
  viewports: Record<string, CanvasViewport>;

  addDashboard: (title?: string) => string;
  renameDashboard: (id: string, title: string) => void;
  removeDashboard: (id: string) => void;
  setActiveDashboard: (id: string | null) => void;

  addWindow: (title?: string, description?: string) => string;
  addMessage: (windowId: string, message: WindowMessage) => void;
  renameWindow: (id: string, title: string) => void;
  setWindowCode: (windowId: string, code: string) => void;
  setWindowFile: (windowId: string, path: string, content: string) => void;
  deleteWindowFile: (windowId: string, path: string) => void;
  clearWindowCode: (windowId: string) => void;
  bumpIframeVersion: (windowId: string) => void;
  setStreaming: (windowId: string, streaming: boolean) => void;
  setCurrentAction: (windowId: string, action: string | null) => void;
  appendReasoningToMessage: (windowId: string, messageId: string, text: string) => void;
  setReasoningStreaming: (windowId: string, streaming: boolean) => void;
  removeWindow: (id: string) => void;
  setActiveWindow: (id: string | null) => void;
  updateWindowLayout: (id: string, layout: Partial<CanvasLayout>) => void;
  setViewport: (dashboardId: string, viewport: CanvasViewport) => void;
  applyTemplate: (template: {
    windows: Array<{
      title: string;
      description: string;
      code: string;
      files: Record<string, string>;
      layoutJson: string | null;
    }>;
  }) => void;
}

let counter = 0;

function generateId(prefix = "win") {
  return `${prefix}-${Date.now()}-${counter++}`;
}

function migrateViewports(
  viewports: Record<string, CanvasViewport> | undefined
): Record<string, CanvasViewport> {
  if (!viewports) return {};
  const migrated: Record<string, CanvasViewport> = {};
  for (const [id, vp] of Object.entries(viewports)) {
    if (vp.panX === 0 && vp.panY === 0 && vp.zoom === 1) continue;
    migrated[id] = vp;
  }
  return migrated;
}

export function getNextPosition(windows: Window[], windowIds: string[]): { x: number; y: number } {
  const dashboardWindows = windows.filter((w) => windowIds.includes(w.id));
  if (dashboardWindows.length === 0) return { x: 0, y: 0 };

  let maxRight = 0;
  let yAtMaxRight = 0;

  for (const w of dashboardWindows) {
    const right = w.layout.x + w.layout.w;
    if (right > maxRight) {
      maxRight = right;
      yAtMaxRight = w.layout.y;
    }
  }

  return { x: maxRight, y: yAtMaxRight };
}

export const useWindowStore = create<WindowStore>()(
  persist(
    (set, get) => ({
      dashboards: [],
      activeDashboardId: null,
      windows: [],
      activeWindowId: null,
      streamingWindowIds: [],
      currentActions: {},
      reasoningStreamingIds: [],
      viewports: {},

      addDashboard: (title = "Dashboard") => {
        const id = generateId("dash");
        set((state) => ({
          dashboards: [...state.dashboards, { id, title, windowIds: [], createdAt: Date.now() }],
          activeDashboardId: id,
        }));
        return id;
      },

      renameDashboard: (id, title) => {
        set((state) => ({
          dashboards: state.dashboards.map((d) =>
            d.id === id ? { ...d, title } : d
          ),
        }));
      },

      removeDashboard: (id) => {
        const dashboard = get().dashboards.find((d) => d.id === id);
        const windowIds = dashboard?.windowIds ?? [];
        set((state) => {
          const nextActions = { ...state.currentActions };
          for (const wid of windowIds) delete nextActions[wid];
          return {
            dashboards: state.dashboards.filter((d) => d.id !== id),
            windows: state.windows.filter((w) => !windowIds.includes(w.id)),
            activeDashboardId: state.activeDashboardId === id ? null : state.activeDashboardId,
            activeWindowId: windowIds.includes(state.activeWindowId ?? "") ? null : state.activeWindowId,
            streamingWindowIds: state.streamingWindowIds.filter((wid) => !windowIds.includes(wid)),
            reasoningStreamingIds: state.reasoningStreamingIds.filter((wid) => !windowIds.includes(wid)),
            currentActions: nextActions,
          };
        });
      },

      setActiveDashboard: (id) => {
        set({ activeDashboardId: id });
      },

      addWindow: (title = "Untitled Window", description = "") => {
        const { windows, dashboards, activeDashboardId } = get();
        let dashId = activeDashboardId;

        if (!dashId || !dashboards.find((d) => d.id === dashId)) {
          dashId = generateId("dash");
          set((state) => ({
            dashboards: [...state.dashboards, { id: dashId!, title: "Dashboard", windowIds: [], createdAt: Date.now() }],
            activeDashboardId: dashId,
          }));
        }

        const dashboard = get().dashboards.find((d) => d.id === dashId);
        const pos = getNextPosition(windows, dashboard?.windowIds ?? []);
        const id = generateId("win");

        const win: Window = {
          id,
          title,
          description,
          messages: [],
          code: null,
          files: {},
          iframeVersion: 0,
          layout: {
            x: pos.x,
            y: pos.y,
            w: 4,
            h: 3,
          },
        };

        set((state) => ({
          windows: [...state.windows, win],
          dashboards: state.dashboards.map((d) =>
            d.id === dashId ? { ...d, windowIds: [...d.windowIds, id] } : d
          ),
        }));
        return id;
      },

      addMessage: (windowId, message) => {
        set({
          windows: get().windows.map((w) =>
            w.id === windowId
              ? { ...w, messages: [...w.messages, message] }
              : w
          ),
        });
      },

      renameWindow: (id, title) => {
        set({
          windows: get().windows.map((w) =>
            w.id === id ? { ...w, title } : w
          ),
        });
      },

      setWindowCode: (windowId, code) => {
        set({
          windows: get().windows.map((w) =>
            w.id === windowId
              ? { ...w, code, files: { ...w.files, "src/App.tsx": code } }
              : w
          ),
        });
      },

      setWindowFile: (windowId, path, content) => {
        set({
          windows: get().windows.map((w) =>
            w.id === windowId
              ? { ...w, files: { ...w.files, [path]: content } }
              : w
          ),
        });
      },

      deleteWindowFile: (windowId, path) => {
        set({
          windows: get().windows.map((w) => {
            if (w.id !== windowId) return w;
            const files = { ...w.files };
            delete files[path];
            return { ...w, files };
          }),
        });
      },

      clearWindowCode: (windowId) => {
        set({
          windows: get().windows.map((w) =>
            w.id === windowId ? { ...w, code: null, iframeVersion: 0 } : w
          ),
        });
      },

      bumpIframeVersion: (windowId) => {
        set({
          windows: get().windows.map((w) =>
            w.id === windowId
              ? { ...w, iframeVersion: w.iframeVersion + 1 }
              : w
          ),
        });
      },

      setStreaming: (windowId, streaming) => {
        set((state) => ({
          streamingWindowIds: streaming
            ? [...state.streamingWindowIds.filter((id) => id !== windowId), windowId]
            : state.streamingWindowIds.filter((id) => id !== windowId),
        }));
      },

      setCurrentAction: (windowId, action) => {
        set((state) => {
          const next = { ...state.currentActions };
          if (action === null) {
            delete next[windowId];
          } else {
            next[windowId] = action;
          }
          return { currentActions: next };
        });
      },

      appendReasoningToMessage: (windowId, messageId, text) => {
        set({
          windows: get().windows.map((w) =>
            w.id === windowId
              ? {
                  ...w,
                  messages: w.messages.map((m) =>
                    m.id === messageId
                      ? { ...m, reasoning: (m.reasoning ?? "") + text }
                      : m
                  ),
                }
              : w
          ),
        });
      },

      setReasoningStreaming: (windowId, streaming) => {
        set((state) => ({
          reasoningStreamingIds: streaming
            ? [...state.reasoningStreamingIds.filter((id) => id !== windowId), windowId]
            : state.reasoningStreamingIds.filter((id) => id !== windowId),
        }));
      },

      removeWindow: (id) => {
        set((state) => {
          const nextActions = { ...state.currentActions };
          delete nextActions[id];
          return {
            windows: state.windows.filter((w) => w.id !== id),
            dashboards: state.dashboards.map((d) => ({
              ...d,
              windowIds: d.windowIds.filter((wid) => wid !== id),
            })),
            activeWindowId:
              state.activeWindowId === id ? null : state.activeWindowId,
            streamingWindowIds: state.streamingWindowIds.filter((wid) => wid !== id),
            reasoningStreamingIds: state.reasoningStreamingIds.filter((wid) => wid !== id),
            currentActions: nextActions,
          };
        });
      },

      setActiveWindow: (id) => {
        set({ activeWindowId: id });
      },

      updateWindowLayout: (id, layout) => {
        set({
          windows: get().windows.map((w) =>
            w.id === id ? { ...w, layout: { ...w.layout, ...layout } } : w
          ),
        });
      },

      setViewport: (dashboardId, viewport) => {
        set((state) => ({
          viewports: { ...state.viewports, [dashboardId]: viewport },
        }));
      },

      applyTemplate: (template) => {
        const { dashboards, activeDashboardId } = get();
        let dashId = activeDashboardId;

        if (!dashId || !dashboards.find((d) => d.id === dashId)) {
          dashId = generateId("dash");
          set((state) => ({
            dashboards: [...state.dashboards, { id: dashId!, title: "Dashboard", windowIds: [], createdAt: Date.now() }],
            activeDashboardId: dashId,
          }));
        }

        const newWindows: Window[] = template.windows.map((tw) => {
          const id = generateId("win");
          const parsed = tw.layoutJson ? JSON.parse(tw.layoutJson) : {};
          const layout: CanvasLayout = {
            x: parsed.x ?? 0,
            y: parsed.y ?? 0,
            w: parsed.w ?? 4,
            h: parsed.h ?? 3,
          };
          return {
            id,
            title: tw.title,
            description: tw.description,
            messages: [],
            code: tw.code,
            files: tw.files,
            iframeVersion: 0,
            layout,
          };
        });

        set((state) => ({
          windows: [...state.windows, ...newWindows],
          dashboards: state.dashboards.map((d) =>
            d.id === dashId ? { ...d, windowIds: [...d.windowIds, ...newWindows.map((w) => w.id)] } : d
          ),
        }));

        fetch("/api/widgets/bootstrap", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            widgets: newWindows.map((w) => ({
              id: w.id,
              title: w.title,
              description: w.description,
              code: w.code,
              files: w.files,
            })),
          }),
        }).catch(console.error);
      },
    }),
    {
      name: "windows-state",
      merge: (persisted, current) => {
        const stored = persisted as Partial<WindowStore> | undefined;
        if (!stored) return current;

        const windows = (stored.windows ?? []).map((w) => {
          const oldLayout = w.layout as unknown as Record<string, unknown>;
          const layout: CanvasLayout = {
            x: (oldLayout.x as number) ?? 0,
            y: (oldLayout.y as number) ?? 0,
            w: (oldLayout.w as number) ?? 4,
            h: (oldLayout.h as number) ?? 3,
          };

          return {
            ...w,
            code: w.code ?? null,
            files: w.files ?? {},
            iframeVersion: w.iframeVersion ?? 0,
            layout,
            messages: (w.messages ?? []).map((m) => ({
              ...m,
              reasoning: m.reasoning ?? undefined,
            })),
          };
        });

        let dashboards = stored.dashboards ?? [];
        if (dashboards.length === 0 && windows.length > 0) {
          dashboards = [{
            id: generateId("dash"),
            title: "Dashboard",
            windowIds: windows.map((w) => w.id),
            createdAt: Date.now(),
          }];
        }

        return {
          ...current,
          ...stored,
          dashboards,
          activeDashboardId: stored.activeDashboardId ?? dashboards[0]?.id ?? null,
          streamingWindowIds: [],
          currentActions: {},
          reasoningStreamingIds: [],
          viewports: migrateViewports(stored.viewports),
          windows,
        };
      },
    }
  )
);
