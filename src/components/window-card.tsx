"use client";

import { useState, useEffect, useCallback, useRef } from "react";
import { createPortal } from "react-dom";
import {
  GripVertical,
  X,
  Maximize2,
  Minimize2,
  RefreshCw,
} from "lucide-react";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { useWindowStore, type Window } from "@/store/window-store";

// ─── TV static noise (shown while building) ───────────────────────────────────

function StaticNoise() {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    let animId: number;
    const W = canvas.width;
    const H = canvas.height;

    function draw() {
      const img = ctx!.createImageData(W, H);
      const d = img.data;
      for (let i = 0; i < d.length; i += 4) {
        const v = (Math.random() * 200) | 0;
        d[i] = v;
        d[i + 1] = v;
        d[i + 2] = v;
        d[i + 3] = Math.random() > 0.15 ? 180 : 0;
      }
      ctx!.putImageData(img, 0, 0);
      animId = requestAnimationFrame(draw);
    }

    draw();
    return () => cancelAnimationFrame(animId);
  }, []);

  return (
    <div className="absolute inset-0 overflow-hidden pointer-events-none">
      <canvas
        ref={canvasRef}
        width={80}
        height={60}
        className="w-full h-full opacity-60"
        style={{ imageRendering: "pixelated" }}
      />
      <div
        className="absolute inset-0"
        style={{
          background:
            "repeating-linear-gradient(0deg, transparent, transparent 2px, rgba(0,0,0,0.25) 2px, rgba(0,0,0,0.25) 4px)",
        }}
      />
    </div>
  );
}

// ─── Window card ──────────────────────────────────────────────────────────────

interface WindowCardProps {
  win: Window;
  onRemove: (id: string) => void;
}

export function WindowCard({ win, onRemove }: WindowCardProps) {
  const [expanded, setExpanded] = useState(false);
  const activeWindowId = useWindowStore((s) => s.activeWindowId);
  const setActiveWindow = useWindowStore((s) => s.setActiveWindow);
  const clearWindowCode = useWindowStore((s) => s.clearWindowCode);
  const isBuilding = useWindowStore((s) =>
    s.streamingWindowIds.includes(win.id)
  );
  const isActive = activeWindowId === win.id;

  const collapse = useCallback(() => setExpanded(false), []);

  useEffect(() => {
    if (!expanded) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") collapse();
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [expanded, collapse]);

  const handleRebuild = useCallback(
    (e: React.MouseEvent) => {
      e.stopPropagation();
      clearWindowCode(win.id);
      setActiveWindow(win.id);
    },
    [win.id, clearWindowCode, setActiveWindow]
  );

  const iframeSrc = `/api/widget/${win.id}/`;

  const header = (isExpanded: boolean) => (
    <div className="flex items-center justify-between gap-2 px-3 py-2 border-b border-[#E8E5E0]">
      <div className="flex items-center gap-2 min-w-0">
        {!isExpanded && (
          <div className="drag-handle cursor-grab active:cursor-grabbing p-0.5 text-[#888] hover:text-[#111114] transition-colors">
            <GripVertical className="h-4 w-4" />
          </div>
        )}
        <span className="font-mono text-xs font-medium uppercase tracking-[0.06em] text-[#111114] truncate">
          {win.title}
        </span>
        {isBuilding && (
          <RefreshCw className="size-3 animate-spin text-[#aaa] shrink-0" />
        )}
      </div>
      <div className="flex items-center gap-1 shrink-0">
        <Button
          variant="ghost"
          size="icon"
          className="h-6 w-6 text-[#888] hover:text-[#111114] hover:bg-[#EFEDE8]"
          onClick={(e) => {
            e.stopPropagation();
            setExpanded(!isExpanded);
          }}
        >
          {isExpanded ? (
            <Minimize2 className="h-3 w-3" />
          ) : (
            <Maximize2 className="h-3 w-3" />
          )}
        </Button>
        <Button
          variant="ghost"
          size="icon"
          className="h-6 w-6 text-[#888] hover:text-[#C0392B] hover:bg-[#EFEDE8]"
          onClick={(e) => {
            e.stopPropagation();
            onRemove(win.id);
          }}
        >
          <X className="h-3 w-3" />
        </Button>
      </div>
    </div>
  );

  const windowContent = () => {
    if (win.code && isBuilding) {
      return (
        <CardContent className="relative flex-1 min-h-0 p-0! overflow-hidden">
          <StaticNoise />
        </CardContent>
      );
    }

    if (win.code) {
      return (
        <CardContent className="relative flex-1 min-h-0 p-0! overflow-hidden">
          <iframe
            key={win.iframeVersion}
            src={iframeSrc}
            className="absolute inset-0 w-full h-full border-0"
            title={win.title}
            sandbox="allow-scripts"
          />
        </CardContent>
      );
    }

    if (isBuilding) {
      return (
        <CardContent className="relative flex-1 min-h-0 p-0! overflow-hidden">
          <StaticNoise />
        </CardContent>
      );
    }

    return (
      <CardContent className="flex-1 p-3 overflow-auto">
        <p className="text-xs text-[#888]">
          {win.description || "Open the chat to start building this window."}
        </p>
      </CardContent>
    );
  };

  return (
    <>
      <Card
        className={cn(
          "h-full flex flex-col rounded-none bg-[#F6F5F2] border-[#E8E5E0] ring-[#E8E5E0] py-0 gap-0 cursor-pointer transition-colors hover:bg-[#EFEDE8]",
          isActive && "ring-1 ring-[#2A7A5B]/60 border-[#2A7A5B]/40"
        )}
        onClick={() => setActiveWindow(win.id)}
      >
        {header(false)}
        {windowContent()}
      </Card>

      {expanded &&
        createPortal(
          <div className="fixed inset-0 z-50 flex flex-col bg-white/80 backdrop-blur-sm animate-in fade-in duration-150">
            <Card className="m-4 flex-1 flex flex-col rounded-none bg-[#F6F5F2] border-[#E8E5E0] ring-[#E8E5E0] py-0 gap-0 overflow-hidden">
              {header(true)}
              {win.code ? (
                <CardContent className="relative flex-1 min-h-0 p-0! overflow-hidden">
                  <iframe
                    key={win.iframeVersion}
                    src={iframeSrc}
                    className="absolute inset-0 w-full h-full border-0"
                    title={win.title}
                    sandbox="allow-scripts"
                  />
                </CardContent>
              ) : (
                <CardContent className="flex-1 p-6 overflow-auto">
                  <p className="text-sm text-[#888]">{win.description}</p>
                </CardContent>
              )}
            </Card>
          </div>,
          document.body
        )}
    </>
  );
}
