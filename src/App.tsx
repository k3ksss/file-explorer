// App — root explorer shell: bootstraps the tree from the API (or restored
// localStorage state) and composes the toolbar, search, sidebar, and panel.
import { useCallback, useEffect, useRef, useState } from "react";
import { AlertTriangle } from "lucide-react";

import { fetchProject, parsePathsToNodes } from "@/api/fileService";
import { useExplorerStore } from "@/store/explorerStore";
import { Toolbar } from "@/components/Toolbar";
import { SearchBar } from "@/components/SearchBar";
import { FileTree } from "@/components/FileTree";
import { MainPanel } from "@/components/MainPanel";
import { AddItemModal } from "@/components/AddItemModal";
import { ContextMenu } from "@/components/ContextMenu";

export function App() {
  const setNodes = useExplorerStore((s) => s.setNodes);
  const resetNavigation = useExplorerStore((s) => s.resetNavigation);
  const nodes = useExplorerStore((s) => s.nodes);
  const sidebarWidth = useExplorerStore((s) => s.sidebarWidth);
  const setSidebarWidth = useExplorerStore((s) => s.setSidebarWidth);
  const [isBootstrapping, setIsBootstrapping] = useState(nodes.length === 0);
  const [bootError, setBootError] = useState(false);
  const [isResizing, setIsResizing] = useState(false);

  // Drag-to-resize the sidebar. Refs hold the gesture's starting point so the
  // move handler can compute a delta without re-subscribing on every render.
  const isResizingRef = useRef(false);
  const startX = useRef(0);
  const startWidth = useRef(0);

  const onResizeStart = useCallback(
    (e: React.MouseEvent) => {
      e.preventDefault();
      isResizingRef.current = true;
      setIsResizing(true);
      startX.current = e.clientX;
      startWidth.current = sidebarWidth;
      document.body.style.cursor = "col-resize";
      document.body.style.userSelect = "none";
    },
    [sidebarWidth],
  );

  useEffect(() => {
    const onMouseMove = (e: MouseEvent) => {
      if (!isResizingRef.current) return;
      const delta = e.clientX - startX.current;
      // Clamp between a still-usable minimum and half a typical viewport.
      const newWidth = Math.min(480, Math.max(160, startWidth.current + delta));
      setSidebarWidth(newWidth);
    };
    const onMouseUp = () => {
      if (!isResizingRef.current) return;
      isResizingRef.current = false;
      setIsResizing(false);
      document.body.style.cursor = "";
      document.body.style.userSelect = "";
    };
    document.addEventListener("mousemove", onMouseMove);
    document.addEventListener("mouseup", onMouseUp);
    return () => {
      document.removeEventListener("mousemove", onMouseMove);
      document.removeEventListener("mouseup", onMouseUp);
    };
  }, [setSidebarWidth]);

  useEffect(() => {
    if (nodes.length === 0) {
      fetchProject()
        .then((data) => {
          setNodes(parsePathsToNodes(data.name, data.filepaths), data.name);
        })
        .catch(() => setBootError(true))
        .finally(() => setIsBootstrapping(false));
    } else {
      setIsBootstrapping(false);
    }
  }, []);

  // Toolbar refresh: hit the API directly, overwrite + reset state, persist.
  const handleRefresh = useCallback(async () => {
    const project = await fetchProject();
    setNodes(parsePathsToNodes(project.name, project.filepaths), project.name);
    resetNavigation();
    setBootError(false);
    setIsBootstrapping(false);
  }, [resetNavigation, setNodes]);

  if (isBootstrapping) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-background">
        <div className="flex flex-col items-center gap-4">
          <div className="h-9 w-9 animate-spin rounded-full border-2 border-primary border-t-transparent" />
          <p
            className="text-sm text-muted-foreground"
            style={{ fontFamily: "'DM Mono', ui-monospace, monospace" }}
          >
            fetching Regular...
          </p>
        </div>
      </div>
    );
  }

  if (bootError) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-background px-4">
        <div className="flex w-full max-w-sm flex-col items-center gap-4 rounded-xl border border-border bg-card p-8 text-center shadow-lg">
          <div className="flex h-12 w-12 items-center justify-center rounded-full bg-destructive/15">
            <AlertTriangle className="h-6 w-6 text-destructive" />
          </div>
          <p className="text-sm text-card-foreground">could not reach the API</p>
          <button
            type="button"
            onClick={handleRefresh}
            className="rounded-md bg-primary px-4 py-2 text-sm font-medium text-primary-foreground transition-colors hover:bg-primary/90"
          >
            Retry
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="app relative flex h-screen flex-col overflow-hidden rounded-xl bg-background">
      <Toolbar onRefresh={handleRefresh} />
      <SearchBar />
      <div className="layout flex flex-1 overflow-hidden">
        <div
          className="relative shrink-0"
          style={{ width: sidebarWidth }}
        >
          <FileTree />
          {/* Drag handle: 4px invisible hit area on the right edge that reveals
              a thin blue line on hover so it reads as draggable. */}
          <div
            onMouseDown={onResizeStart}
            className="absolute right-0 top-0 bottom-0 z-10 w-1 cursor-col-resize bg-transparent transition-colors duration-150 hover:bg-accent-blue/60"
          />
        </div>
        <main
          className="flex-1 overflow-hidden"
          style={{ pointerEvents: isResizing ? "none" : undefined }}
        >
          <MainPanel />
        </main>
      </div>
      <AddItemModal />
      <ContextMenu />
    </div>
  );
}