"use client";

import { useMemo, useCallback, useState, useEffect, useRef } from "react";
import { LayoutGrid, TrendingUp, Shield, Globe } from "lucide-react";
import { useWindowStore } from "@/store/window-store";
import { WindowCard } from "@/components/window-card";
import { deleteWindowFromDb, scheduleSyncToServer } from "@/lib/sync-db";
import { ScrollArea } from "@/components/ui/scroll-area";
import { CreateWindowDialog } from "@/components/create-window-dialog";
import { CELL_W, CELL_H, MARGIN, InfiniteCanvas } from "@/components/infinite-canvas";
import { DraggableWidget } from "@/components/draggable-widget";
import { ZoomControls } from "@/components/zoom-controls";
import type { CanvasLayout } from "@/store/window-store";

interface Template {
  name: string;
  description: string;
  icon: string;
  widgetCount: number;
  widgets: Array<{
    title: string;
    description: string;
    code: string;
    files: Record<string, string>;
    layoutJson: string | null;
  }>;
}

const ICON_MAP: Record<string, typeof TrendingUp> = {
  trending: TrendingUp,
  globe: Globe,
  shield: Shield,
};

function TemplateGallery({ containerRef }: { containerRef: React.RefObject<HTMLDivElement | null> }) {
  const [templates, setTemplates] = useState<Template[]>([]);
  const [loading, setLoading] = useState(true);
  const [applying, setApplying] = useState<string | null>(null);
  const applyTemplate = useWindowStore((s) => s.applyTemplate);
  const renameDashboard = useWindowStore((s) => s.renameDashboard);
  const setViewport = useWindowStore((s) => s.setViewport);
  const activeDashboardId = useWindowStore((s) => s.activeDashboardId);
  const containerEl = containerRef.current;

  useEffect(() => {
    fetch("/api/templates")
      .then((r) => r.json())
      .then(setTemplates)
      .catch(() => {})
      .finally(() => setLoading(false));
  }, []);

  const handleApply = async (template: Template) => {
    setApplying(template.name);
    applyTemplate({ windows: template.widgets });
    if (activeDashboardId) {
      renameDashboard(activeDashboardId, template.name);
    }

    // Fit-to-view after applying template
    if (activeDashboardId && containerEl) {
      const stepX = CELL_W + MARGIN;
      const stepY = CELL_H + MARGIN;
      let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
      for (const w of template.widgets) {
        const layout = w.layoutJson ? JSON.parse(w.layoutJson) : { x: 0, y: 0, w: 4, h: 3 };
        const px = layout.x * stepX;
        const py = layout.y * stepY;
        const pw = layout.w * stepX - MARGIN;
        const ph = layout.h * stepY - MARGIN;
        minX = Math.min(minX, px);
        minY = Math.min(minY, py);
        maxX = Math.max(maxX, px + pw);
        maxY = Math.max(maxY, py + ph);
      }
      const contentW = maxX - minX;
      const contentH = maxY - minY;
      const padding = 60;
      const cw = containerEl.clientWidth;
      const ch = containerEl.clientHeight;
      const fitZoom = Math.min(1, Math.min((cw - padding * 2) / contentW, (ch - padding * 2) / contentH));
      const fitPanX = (cw - contentW * fitZoom) / 2 - minX * fitZoom;
      const fitPanY = (ch - contentH * fitZoom) / 2 - minY * fitZoom;
      setViewport(activeDashboardId, { panX: fitPanX, panY: fitPanY, zoom: fitZoom });
    }

    scheduleSyncToServer();
    setApplying(null);
  };

  if (loading) {
    return (
      <div className="w-full max-w-5xl mx-auto px-8">
        <p className="text-[11px] text-[#aaa] uppercase tracking-wider mb-4">Templates</p>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
          {[1, 2, 3].map((i) => (
            <div key={i} className="h-56 skeleton-shimmer" />
          ))}
        </div>
      </div>
    );
  }

  if (templates.length === 0) return null;

  return (
    <div className="w-full max-w-5xl mx-auto px-8">
      <p className="text-[11px] text-[#aaa] uppercase tracking-wider mb-4">Or start from a template</p>
      <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
        {templates.map((template) => {
          const Icon = ICON_MAP[template.icon] || LayoutGrid;
          const isApplying = applying === template.name;
          return (
            <button
              key={template.name}
              onClick={() => handleApply(template)}
              disabled={isApplying}
              className="group relative flex flex-col bg-[#F6F5F2]/30 border border-[#E8E5E0] hover:border-[#D8D5D0] hover:bg-[#F6F5F2]/60 transition-all text-left disabled:opacity-50 overflow-hidden"
            >
              <div className="flex flex-col gap-2 p-5">
                <div className="flex items-center gap-2">
                  <Icon className="w-4 h-4 text-[#888] group-hover:text-[#111114] transition-colors" />
                  <span className="text-xs font-medium uppercase tracking-wider text-[#111114]">
                    {template.name}
                  </span>
                </div>
                <p className="text-[11px] text-[#888] leading-relaxed">
                  {template.description}
                </p>
                <div className="text-[10px] text-[#aaa]">
                  {template.widgetCount} windows
                </div>
              </div>
              {isApplying && (
                <div className="absolute inset-0 flex items-center justify-center bg-white/80">
                  <span className="text-xs text-[#aaa] animate-pulse">Loading...</span>
                </div>
              )}
            </button>
          );
        })}
      </div>
    </div>
  );
}

export function DashboardGrid() {
  const [hydrated, setHydrated] = useState(false);
  useEffect(() => {
    const unsub = useWindowStore.persist.onFinishHydration(() => setHydrated(true));
    // eslint-disable-next-line react-hooks/set-state-in-effect -- needed for Zustand hydration check
    if (useWindowStore.persist.hasHydrated()) setHydrated(true);
    return unsub;
  }, []);

  const allWindows = useWindowStore((s) => s.windows);
  const dashboards = useWindowStore((s) => s.dashboards);
  const activeDashboardId = useWindowStore((s) => s.activeDashboardId);
  const updateWindowLayout = useWindowStore((s) => s.updateWindowLayout);
  const removeWindow = useWindowStore((s) => s.removeWindow);
  const viewports = useWindowStore((s) => s.viewports);
  const setViewport = useWindowStore((s) => s.setViewport);

  const containerRef = useRef<HTMLDivElement>(null);
  const [containerSize, setContainerSize] = useState({ width: 0, height: 0 });

  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;
    const observer = new ResizeObserver((entries) => {
      const entry = entries[0];
      if (entry) {
        setContainerSize({
          width: entry.contentRect.width,
          height: entry.contentRect.height,
        });
      }
    });
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  const activeDashboard = dashboards.find((d) => d.id === activeDashboardId);

  const windows = useMemo(() => {
    if (!activeDashboard) return allWindows;
    return allWindows.filter((w) => activeDashboard.windowIds.includes(w.id));
  }, [allWindows, activeDashboard]);

  const DEFAULT_VIEWPORT = { panX: 24, panY: 60, zoom: 1 };

  const viewport = activeDashboardId
    ? viewports[activeDashboardId] ?? DEFAULT_VIEWPORT
    : DEFAULT_VIEWPORT;

  const handleViewportChange = useCallback(
    (panX: number, panY: number, zoom: number) => {
      if (activeDashboardId) {
        setViewport(activeDashboardId, { panX, panY, zoom });
      }
    },
    [activeDashboardId, setViewport]
  );

  const handleRemove = useCallback(
    (id: string) => {
      removeWindow(id);
      deleteWindowFromDb(id);
    },
    [removeWindow]
  );

  const handleLayoutChange = useCallback(
    (windowId: string, layout: CanvasLayout) => {
      updateWindowLayout(windowId, layout);
    },
    [updateWindowLayout]
  );

  if (!hydrated) {
    return <div ref={containerRef} className="min-w-0 flex-1 w-full overflow-hidden" />;
  }

  return (
    <div ref={containerRef} className="min-w-0 flex-1 w-full overflow-hidden relative">
      {windows.length === 0 ? (
        <ScrollArea className="h-full w-full">
          <div className="flex flex-col items-center justify-center min-h-full py-16 gap-12">
            <div className="flex flex-col items-center gap-1.5 text-center">
              <div className="flex items-center justify-center w-10 h-10 bg-[#F6F5F2] text-[#aaa] mb-2">
                <LayoutGrid className="w-5 h-5" />
              </div>
              <div className="text-sm font-medium text-[#111114] uppercase tracking-widest">
                No Windows Yet
              </div>
              <p className="text-xs text-[#888] max-w-xs">
                Get started by adding your first window or pick a template below.
              </p>
              <div className="mt-3">
                <CreateWindowDialog />
              </div>
            </div>
            <TemplateGallery containerRef={containerRef} />
          </div>
        </ScrollArea>
      ) : (
        <>
          <InfiniteCanvas
            panX={viewport.panX}
            panY={viewport.panY}
            zoom={viewport.zoom}
            onViewportChange={handleViewportChange}
          >
            {windows.map((win) => (
              <DraggableWidget
                key={win.id}
                x={win.layout.x}
                y={win.layout.y}
                w={win.layout.w}
                h={win.layout.h}
                zoom={viewport.zoom}
                onLayoutChange={(layout) => handleLayoutChange(win.id, layout)}
              >
                <WindowCard win={win} onRemove={handleRemove} />
              </DraggableWidget>
            ))}
          </InfiniteCanvas>
          <ZoomControls
            zoom={viewport.zoom}
            panX={viewport.panX}
            panY={viewport.panY}
            containerWidth={containerSize.width}
            containerHeight={containerSize.height}
            widgets={windows}
            onViewportChange={handleViewportChange}
          />
        </>
      )}
    </div>
  );
}
