"use client";

import { DashboardGrid } from "@/components/dashboard-grid";
import { ChatSidebar } from "@/components/chat-sidebar";
import { CreateWindowDialog } from "@/components/create-window-dialog";
import { DashboardPicker } from "@/components/dashboard-picker";
import { ScrambleText } from "@/components/scramble-text";

export default function Home() {
  return (
    <div className="flex h-screen overflow-hidden bg-white">
      <div className="flex flex-col flex-1 min-w-0">
        <header className="flex items-center justify-between px-5 py-3">
          <h1 className="font-mono text-xs font-medium uppercase tracking-[0.08em] text-[#111114]">
            <ScrambleText
              text="Windows"
              charClassName={() => "text-[#111114]"}
            />
          </h1>
          <div className="flex items-center gap-2">
            <DashboardPicker />
            <CreateWindowDialog />
          </div>
        </header>
        <DashboardGrid />
      </div>
      <ChatSidebar />
    </div>
  );
}
