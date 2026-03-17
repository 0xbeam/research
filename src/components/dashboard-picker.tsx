"use client";

import { useState, useRef, useEffect, useCallback } from "react";
import { ChevronDown, Plus, Pencil, Check, Trash2, LayoutDashboard } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils";
import { useWindowStore } from "@/store/window-store";
import { scheduleSyncToServer } from "@/lib/sync-db";

export function DashboardPicker() {
  const dashboards = useWindowStore((s) => s.dashboards);
  const activeDashboardId = useWindowStore((s) => s.activeDashboardId);
  const addDashboard = useWindowStore((s) => s.addDashboard);
  const renameDashboard = useWindowStore((s) => s.renameDashboard);
  const removeDashboard = useWindowStore((s) => s.removeDashboard);
  const setActiveDashboard = useWindowStore((s) => s.setActiveDashboard);

  const [open, setOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editValue, setEditValue] = useState("");
  const [creatingNew, setCreatingNew] = useState(false);
  const [newName, setNewName] = useState("");
  const dropdownRef = useRef<HTMLDivElement>(null);
  const editInputRef = useRef<HTMLInputElement>(null);
  const newInputRef = useRef<HTMLInputElement>(null);

  const activeDashboard = dashboards.find((d) => d.id === activeDashboardId);

  useEffect(() => {
    if (!open) return;
    const handler = (e: MouseEvent) => {
      if (dropdownRef.current && !dropdownRef.current.contains(e.target as Node)) {
        setOpen(false);
        setEditingId(null);
        setCreatingNew(false);
      }
    };
    document.addEventListener("mousedown", handler);
    return () => document.removeEventListener("mousedown", handler);
  }, [open]);

  useEffect(() => {
    if (editingId && editInputRef.current) {
      editInputRef.current.focus();
      editInputRef.current.select();
    }
  }, [editingId]);

  useEffect(() => {
    if (creatingNew && newInputRef.current) {
      newInputRef.current.focus();
    }
  }, [creatingNew]);

  const handleSelect = useCallback((id: string) => {
    setActiveDashboard(id);
    setOpen(false);
    setEditingId(null);
    setCreatingNew(false);
    scheduleSyncToServer();
  }, [setActiveDashboard]);

  const handleStartEdit = useCallback((e: React.MouseEvent, id: string, title: string) => {
    e.stopPropagation();
    setEditingId(id);
    setEditValue(title);
  }, []);

  const handleFinishEdit = useCallback(() => {
    if (editingId && editValue.trim()) {
      renameDashboard(editingId, editValue.trim());
      scheduleSyncToServer();
    }
    setEditingId(null);
  }, [editingId, editValue, renameDashboard]);

  const handleCreateNew = useCallback(() => {
    const name = newName.trim() || "Dashboard";
    const id = addDashboard(name);
    setActiveDashboard(id);
    setCreatingNew(false);
    setNewName("");
    scheduleSyncToServer();
  }, [newName, addDashboard, setActiveDashboard]);

  const handleDelete = useCallback((e: React.MouseEvent, id: string) => {
    e.stopPropagation();
    const dashboard = dashboards.find((d) => d.id === id);
    const windowIds = dashboard?.windowIds ?? [];
    removeDashboard(id);

    // Delete windows and dashboard from the server DB
    for (const wid of windowIds) {
      fetch("/api/widgets", {
        method: "DELETE",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id: wid }),
      }).catch(() => {});
    }
    fetch("/api/sync", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        dashboards: useWindowStore.getState().dashboards.map((d) => ({
          id: d.id, title: d.title, windowIds: d.windowIds, createdAt: d.createdAt,
        })),
        widgets: useWindowStore.getState().windows.map((w) => ({
          id: w.id, title: w.title, description: w.description, code: w.code,
          layout: w.layout, messages: w.messages,
        })),
      }),
    }).catch(() => {});
  }, [removeDashboard, dashboards]);

  if (dashboards.length === 0) return null;

  return (
    <div className="relative" ref={dropdownRef}>
      <Button
        size="sm"
        onClick={() => setOpen(!open)}
        className={cn(
          "gap-1.5 border border-[#E8E5E0] bg-[#F6F5F2] text-[#111114] hover:bg-[#EFEDE8] uppercase tracking-wider text-xs",
          open && "bg-[#EFEDE8]"
        )}
      >
        <LayoutDashboard className="h-4 w-4" />
        <span className="max-w-[140px] truncate">
          {activeDashboard?.title ?? "Dashboard"}
        </span>
        <ChevronDown className={cn("h-3 w-3 transition-transform", open && "rotate-180")} />
      </Button>

      {open && (
        <div className="absolute top-full left-0 mt-1 z-50 min-w-[220px] border border-[#E8E5E0] bg-[#F6F5F2] shadow-xl">
          <div className="py-1">
            {dashboards.map((d) => (
              <div
                key={d.id}
                onClick={() => editingId !== d.id && handleSelect(d.id)}
                className={cn(
                  "flex items-center gap-2 px-3 py-1.5 text-xs uppercase tracking-wider cursor-pointer transition-colors",
                  d.id === activeDashboardId
                    ? "text-[#111114] bg-[#EFEDE8]/50"
                    : "text-[#aaa] hover:text-[#111114] hover:bg-[#EFEDE8]/30"
                )}
              >
                {editingId === d.id ? (
                  <form
                    className="flex-1 flex items-center gap-1"
                    onSubmit={(e) => { e.preventDefault(); handleFinishEdit(); }}
                  >
                    <Input
                      ref={editInputRef}
                      value={editValue}
                      onChange={(e) => setEditValue(e.target.value)}
                      onBlur={handleFinishEdit}
                      className="h-6 text-xs bg-white border-[#D8D5D0] px-1.5 py-0"
                    />
                    <button type="submit" className="text-[#2A7A5B] hover:text-[#1F5F46] shrink-0">
                      <Check className="h-3 w-3" />
                    </button>
                  </form>
                ) : (
                  <>
                    <span className="flex-1 truncate">{d.title}</span>
                    <button
                      onClick={(e) => handleStartEdit(e, d.id, d.title)}
                      className="opacity-0 group-hover:opacity-100 text-[#888] hover:text-[#111114] shrink-0"
                      style={{ opacity: d.id === activeDashboardId ? 0.6 : 0 }}
                      onMouseEnter={(e) => { (e.currentTarget as HTMLElement).style.opacity = "1"; }}
                      onMouseLeave={(e) => { (e.currentTarget as HTMLElement).style.opacity = d.id === activeDashboardId ? "0.6" : "0"; }}
                    >
                      <Pencil className="h-3 w-3" />
                    </button>
                    {dashboards.length > 1 && (
                      <button
                        onClick={(e) => handleDelete(e, d.id)}
                        className="text-[#888] hover:text-[#C0392B] shrink-0"
                        style={{ opacity: 0 }}
                        onMouseEnter={(e) => { (e.currentTarget as HTMLElement).style.opacity = "1"; }}
                        onMouseLeave={(e) => { (e.currentTarget as HTMLElement).style.opacity = "0"; }}
                      >
                        <Trash2 className="h-3 w-3" />
                      </button>
                    )}
                  </>
                )}
              </div>
            ))}
          </div>

          <div className="border-t border-[#E8E5E0]">
            {creatingNew ? (
              <form
                className="flex items-center gap-1.5 px-3 py-2"
                onSubmit={(e) => { e.preventDefault(); handleCreateNew(); }}
              >
                <Input
                  ref={newInputRef}
                  value={newName}
                  onChange={(e) => setNewName(e.target.value)}
                  placeholder="Dashboard name…"
                  className="h-6 text-xs bg-white border-[#D8D5D0] px-1.5 py-0 flex-1"
                />
                <button type="submit" className="text-[#2A7A5B] hover:text-[#1F5F46] shrink-0">
                  <Check className="h-3 w-3" />
                </button>
              </form>
            ) : (
              <button
                onClick={() => setCreatingNew(true)}
                className="flex items-center gap-1.5 w-full px-3 py-2 text-xs uppercase tracking-wider text-[#888] hover:text-[#111114] hover:bg-[#EFEDE8]/30 transition-colors"
              >
                <Plus className="h-3 w-3" />
                New Dashboard
              </button>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
