// FileTree — sidebar container that renders the root nodes and handles
// tree-wide keyboard navigation and expand/collapse controls.
import { useCallback, useMemo, type KeyboardEvent } from "react";
import { ChevronsDownUp, ChevronsUpDown } from "lucide-react";
import { toast } from "sonner";

import type { FileNode } from "@/types";
import { useExplorerStore } from "@/store/explorerStore";
import { Badge } from "@/components/ui/badge";
import { ScrollArea } from "@/components/ui/scroll-area";
import { TreeNode } from "@/components/TreeNode";

function sortSiblings(list: FileNode[]): FileNode[] {
  return [...list].sort((a, b) => {
    if (a.type !== b.type) return a.type === "folder" ? -1 : 1;
    return a.name.localeCompare(b.name);
  });
}

/** Flatten the tree into the list of nodes currently visible (respecting expansion). */
function flattenVisible(
  nodes: FileNode[],
  expandedIds: string[],
): FileNode[] {
  const childrenOf = (parentId: string | null) =>
    sortSiblings(nodes.filter((n) => n.parentId === parentId));

  const out: FileNode[] = [];
  const walk = (parentId: string | null) => {
    for (const node of childrenOf(parentId)) {
      out.push(node);
      if (node.type === "folder" && expandedIds.includes(node.id)) {
        walk(node.id);
      }
    }
  };
  walk(null);
  return out;
}

export function FileTree() {
  const nodes = useExplorerStore((s) => s.nodes);
  const expandedIds = useExplorerStore((s) => s.expandedIds);
  const focusedId = useExplorerStore((s) => s.focusedId);
  const setFocusedId = useExplorerStore((s) => s.setFocusedId);
  const toggleExpand = useExplorerStore((s) => s.toggleExpand);
  const navigateTo = useExplorerStore((s) => s.navigateTo);
  const selectNode = useExplorerStore((s) => s.selectNode);
  const deleteNode = useExplorerStore((s) => s.deleteNode);
  const expandAll = useExplorerStore((s) => s.expandAll);
  const collapseAll = useExplorerStore((s) => s.collapseAll);

  const rootNodes = useMemo(
    () => sortSiblings(nodes.filter((n) => n.parentId === null)),
    [nodes],
  );

  const visible = useMemo(
    () => flattenVisible(nodes, expandedIds),
    [nodes, expandedIds],
  );

  const handleKeyDown = useCallback(
    (e: KeyboardEvent<HTMLElement>) => {
      if (visible.length === 0) return;
      const idx = visible.findIndex((n) => n.id === focusedId);
      const current = idx >= 0 ? visible[idx] : undefined;

      switch (e.key) {
        case "ArrowDown": {
          e.preventDefault();
          const next = visible[Math.min(idx + 1, visible.length - 1)] ?? visible[0];
          setFocusedId(next.id);
          break;
        }
        case "ArrowUp": {
          e.preventDefault();
          const prev = idx <= 0 ? visible[0] : visible[idx - 1];
          setFocusedId(prev.id);
          break;
        }
        case "ArrowRight": {
          if (!current) return;
          e.preventDefault();
          if (current.type === "folder") {
            if (!expandedIds.includes(current.id)) toggleExpand(current.id);
            else {
              const child = visible[idx + 1];
              if (child && child.parentId === current.id) setFocusedId(child.id);
            }
          }
          break;
        }
        case "ArrowLeft": {
          if (!current) return;
          e.preventDefault();
          if (current.type === "folder" && expandedIds.includes(current.id)) {
            toggleExpand(current.id);
          } else if (current.parentId) {
            setFocusedId(current.parentId);
          }
          break;
        }
        case "Enter": {
          if (!current) return;
          e.preventDefault();
          if (current.type === "folder") navigateTo(current.id);
          else selectNode(current.id);
          break;
        }
        case "Delete": {
          if (!current) return;
          e.preventDefault();
          if (window.confirm(`Delete "${current.name}"?`)) {
            const fallback = visible[idx + 1] ?? visible[idx - 1];
            deleteNode(current.id);
            setFocusedId(fallback ? fallback.id : null);
            toast.success(`Deleted ${current.name}`);
          }
          break;
        }
        default:
          break;
      }
    },
    [
      visible,
      focusedId,
      expandedIds,
      setFocusedId,
      toggleExpand,
      navigateTo,
      selectNode,
      deleteNode,
    ],
  );

  const toolBtn =
    "flex h-6 w-6 items-center justify-center rounded text-muted-foreground transition-colors hover:bg-sidebar-accent hover:text-foreground";

  return (
    <aside
      className="flex h-full w-full flex-col border-r border-border bg-background-primary outline-none"
      tabIndex={0}
      onKeyDown={handleKeyDown}
    >
      <header className="flex items-center justify-between gap-2 border-b border-sidebar-border px-3 py-2.5">
        <span className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
          Explorer
        </span>
        <div className="flex items-center gap-0.5">
          <button
            type="button"
            aria-label="Expand all"
            title="Expand all"
            onClick={expandAll}
            className={toolBtn}
          >
            <ChevronsUpDown className="h-3.5 w-3.5" />
          </button>
          <button
            type="button"
            aria-label="Collapse all"
            title="Collapse all"
            onClick={collapseAll}
            className={toolBtn}
          >
            <ChevronsDownUp className="h-3.5 w-3.5" />
          </button>
          <Badge
            variant="secondary"
            className="ml-1 bg-accent-amber/15 text-[10px] text-accent-amber"
          >
            Regular
          </Badge>
        </div>
      </header>

      <ScrollArea className="flex-1 [&_[data-radix-scroll-area-viewport]>div]:!block [&_[data-radix-scroll-area-viewport]>div]:!min-w-0">
        <div className="w-full min-w-0 py-1.5 pr-1">
          {rootNodes.length === 0 ? (
            <p className="px-3 py-4 text-xs text-muted-foreground">
              No files to display.
            </p>
          ) : (
            rootNodes.map((node) => (
              <TreeNode key={node.id} node={node} depth={0} />
            ))
          )}
        </div>
      </ScrollArea>
    </aside>
  );
}