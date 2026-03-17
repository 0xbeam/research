"use client";

import { Plus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useWindowStore } from "@/store/window-store";
import { scheduleSyncToServer } from "@/lib/sync-db";

export function CreateWindowDialog() {
  const addWindow = useWindowStore((s) => s.addWindow);
  const setActiveWindow = useWindowStore((s) => s.setActiveWindow);

  return (
    <Button
      size="sm"
      className="gap-1.5 border border-[#E8E5E0] bg-[#F6F5F2] text-[#111114] hover:bg-[#EFEDE8] font-mono uppercase tracking-wider text-xs"
      onClick={() => {
        const id = addWindow();
        setActiveWindow(id);
        scheduleSyncToServer();
      }}
    >
      <Plus className="h-4 w-4" />
      Add Window
    </Button>
  );
}
