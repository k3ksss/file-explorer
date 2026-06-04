// Toolbar — top bar with back/forward/up navigation, project title, and the
// refresh action that resets the tree to the original API state.
import { useState, useEffect, useCallback } from "react";
import {
  ArrowLeft,
  ArrowRight,
  ArrowUp,
  Copy,
  RefreshCw,
  Plus,
} from "lucide-react";
import { toast } from "sonner";

import { useExplorerStore } from "@/store/explorerStore";
import type { FileNode } from "@/types";
import { cn } from "@/lib/utils";

/** Reconstruct a breadcrumb path string from a folder id. */
function getPath(currentFolderId: string, nodes: FileNode[]): string {
  if (currentFolderId === "root") return "root";
  const parts: string[] = [];
  let current = nodes.find((n) => n.id === currentFolderId);
  while (current) {
    parts.unshift(current.name);
    const parentId = current.parentId;
    current = nodes.find((n) => n.id === parentId);
  }
  return parts.join("/") || "root";
}

type ToolbarProps = {
  /** Re-hits the project API, overwrites the store, and resets navigation. */
  onRefresh?: () => Promise<unknown> | unknown;
};

export function Toolbar({ onRefresh }: ToolbarProps) {
  const nodes = useExplorerStore((s) => s.nodes);
  const currentFolderId = useExplorerStore((s) => s.currentFolderId);
  const historyPos = useExplorerStore((s) => s.historyPos);
  const historyStack = useExplorerStore((s) => s.historyStack);
  const projectName = useExplorerStore((s) => s.projectName);

  const goBack = useExplorerStore((s) => s.goBack);
  const goForward = useExplorerStore((s) => s.goForward);
  const goUp = useExplorerStore((s) => s.goUp);
  const openAddItemModal = useExplorerStore((s) => s.openAddItemModal);

  const [refreshing, setRefreshing] = useState(false);

  const canGoBack = historyPos > 0;
  const canGoForward = historyPos < historyStack.length - 1;
  const canGoUp = currentFolderId !== "root";
  const path = getPath(currentFolderId, nodes);

  const MONO = "'DM Mono', ui-monospace, monospace";
  const navBtn =
    "flex h-7 w-7 items-center justify-center rounded-md border border-border text-foreground transition-all duration-150 ease-out hover:bg-accent disabled:cursor-not-allowed disabled:opacity-30 disabled:hover:bg-transparent";

  const handleRefresh = useCallback(async () => {
    if (refreshing) return;
    setRefreshing(true);
    try {
      await onRefresh?.();
    } finally {
      setRefreshing(false);
    }
  }, [onRefresh, refreshing]);

  const handleCopyPath = useCallback(() => {
    navigator.clipboard?.writeText(path).then(
      () => toast.success("Copied!", { description: path }),
      () => toast.error("Could not copy path"),
    );
  }, [path]);

  const handleOpenModal = useCallback(() => {
    openAddItemModal(currentFolderId);
  }, [openAddItemModal, currentFolderId]);

  // Keyboard shortcuts
  useEffect(() => {
    const handler = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement;
      const isInput =
        target.tagName === "INPUT" ||
        target.tagName === "TEXTAREA" ||
        target.isContentEditable;

      if (e.altKey && e.key === "ArrowLeft" && !isInput) {
        e.preventDefault();
        if (canGoBack) goBack();
      }
      if (e.altKey && e.key === "ArrowRight" && !isInput) {
        e.preventDefault();
        if (canGoForward) goForward();
      }
      if (e.altKey && e.key === "ArrowUp" && !isInput) {
        e.preventDefault();
        if (canGoUp) goUp();
      }
    };

    window.addEventListener("keydown", handler);
    return () => window.removeEventListener("keydown", handler);
  }, [canGoBack, canGoForward, canGoUp, goBack, goForward, goUp]);

  return (
    <div className="flex h-11 items-center gap-2 border-b border-border bg-background-primary px-3">
        {/* Project name badge */}
        <span
          className="flex shrink-0 items-center rounded-full bg-accent-amber/15 px-2.5 py-0.5 text-xs font-medium text-accent-amber"
        >
          {projectName || "Regular"}
        </span>

        {/* Divider */}
        <div className="mx-1 h-5 w-px bg-border" />

        {/* Navigation buttons */}
        <button
          type="button"
          aria-label="Back"
          disabled={!canGoBack}
          onClick={goBack}
          className={navBtn}
        >
          <ArrowLeft className="h-4 w-4" />
        </button>

        <button
          type="button"
          aria-label="Forward"
          disabled={!canGoForward}
          onClick={goForward}
          className={navBtn}
        >
          <ArrowRight className="h-4 w-4" />
        </button>

        <button
          type="button"
          aria-label="Up"
          disabled={!canGoUp}
          onClick={goUp}
          className={navBtn}
        >
          <ArrowUp className="h-4 w-4" />
        </button>

        {/* Path bar */}
        <div className="flex flex-1 items-center gap-2 overflow-hidden rounded-md border border-border bg-background px-2 py-1">
          <span
            className="truncate text-sm text-muted-foreground"
            style={{ fontFamily: MONO }}
          >
            {path}
          </span>
          <button
            type="button"
            aria-label="Copy path"
            onClick={handleCopyPath}
            className="ml-auto shrink-0 rounded p-0.5 text-muted-foreground transition-colors hover:bg-accent hover:text-foreground"
          >
            <Copy className="h-3.5 w-3.5" />
          </button>
        </div>

        {/* Divider */}
        <div className="mx-1 h-5 w-px bg-border" />

        {/* Refresh */}
        <button
          type="button"
          aria-label="Refresh"
          onClick={handleRefresh}
          className="flex h-7 w-7 items-center justify-center rounded-md border border-border bg-background text-foreground transition-colors hover:bg-accent"
        >
          <RefreshCw className={cn("h-4 w-4", refreshing && "animate-spin")} />
        </button>

        {/* New */}
        <button
          type="button"
          aria-label="New item"
          onClick={handleOpenModal}
          className="flex h-7 items-center gap-1 rounded-md border border-accent-blue/40 bg-accent-blue/10 px-2.5 text-xs font-medium text-accent-blue transition-colors hover:bg-accent-blue/20"
        >
          <Plus className="h-3.5 w-3.5" />
          new
        </button>
    </div>
  );
}
