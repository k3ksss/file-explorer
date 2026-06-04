// ContextMenu — right-click menu offering per-node actions (add, copy, delete).
import { useEffect, useRef } from "react";
import { Copy, FilePlus, FolderOpen, Trash2 } from "lucide-react";
import { toast } from "sonner";

import { useExplorerStore } from "@/store/explorerStore";
import { cn } from "@/lib/utils";

/** Strip the "f:" / "fi:" id prefix to recover the node's path. */
function nodePathById(id: string): string {
  const idx = id.indexOf(":");
  return idx >= 0 ? id.slice(idx + 1) : id;
}

/**
 * Floating context menu, positioned absolutely at the cursor inside the app
 * shell. Driven by `contextMenu` state in the explorer store. Closes on an
 * outside click or the Escape key.
 */
export function ContextMenu() {
  const menu = useExplorerStore((s) => s.contextMenu);
  const nodes = useExplorerStore((s) => s.nodes);
  const expandedIds = useExplorerStore((s) => s.expandedIds);
  const closeContextMenu = useExplorerStore((s) => s.closeContextMenu);
  const navigateTo = useExplorerStore((s) => s.navigateTo);
  const selectNode = useExplorerStore((s) => s.selectNode);
  const deleteNode = useExplorerStore((s) => s.deleteNode);
  const toggleExpand = useExplorerStore((s) => s.toggleExpand);
  const openAddItemModal = useExplorerStore((s) => s.openAddItemModal);

  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!menu) return;
    const onPointer = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) {
        closeContextMenu();
      }
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") closeContextMenu();
    };
    window.addEventListener("mousedown", onPointer);
    window.addEventListener("keydown", onKey);
    return () => {
      window.removeEventListener("mousedown", onPointer);
      window.removeEventListener("keydown", onKey);
    };
  }, [menu, closeContextMenu]);

  if (!menu) return null;
  const node = nodes.find((n) => n.id === menu.nodeId);
  if (!node) return null;

  const isFolder = node.type === "folder";

  const runAndClose = (fn: () => void) => () => {
    fn();
    closeContextMenu();
  };

  const handleCopyPath = runAndClose(() => {
    const path = nodePathById(node.id);
    navigator.clipboard?.writeText(path).then(
      () => toast.success("Path copied", { description: path }),
      () => toast.error("Could not copy path"),
    );
  });

  const handleAddInside = runAndClose(() => {
    openAddItemModal(node.id);
    if (!expandedIds.includes(node.id)) toggleExpand(node.id);
  });

  const handleOpen = runAndClose(() => {
    if (isFolder) navigateTo(node.id);
    else selectNode(node.id);
  });

  const handleDelete = runAndClose(() => {
    deleteNode(node.id);
    toast.success(`Deleted ${node.name}`);
  });

  const itemClass =
    "flex w-full items-center gap-2 rounded-sm px-2 py-1.5 text-left text-sm text-popover-foreground transition-colors hover:bg-accent hover:text-accent-foreground";

  return (
    <div
      ref={ref}
      role="menu"
      style={{ position: "absolute", top: menu.y, left: menu.x }}
      className="z-50 w-44 rounded-md border border-border bg-popover p-1 shadow-lg"
    >
      <button type="button" className={itemClass} onClick={handleCopyPath}>
        <Copy className="h-4 w-4" />
        Copy path
      </button>
      {isFolder && (
        <button type="button" className={itemClass} onClick={handleAddInside}>
          <FilePlus className="h-4 w-4" />
          Add inside
        </button>
      )}
      {isFolder && (
        <button type="button" className={itemClass} onClick={handleOpen}>
          <FolderOpen className="h-4 w-4" />
          Open
        </button>
      )}
      <div className="my-1 h-px bg-border" />
      <button
        type="button"
        className={cn(itemClass, "text-destructive hover:bg-destructive/15 hover:text-destructive")}
        onClick={handleDelete}
      >
        <Trash2 className="h-4 w-4" />
        Delete
      </button>
    </div>
  );
}