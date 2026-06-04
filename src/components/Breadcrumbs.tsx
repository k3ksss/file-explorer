// Breadcrumbs — clickable path trail for the current folder in the main panel.
import { useMemo } from "react";
import { ChevronRight } from "lucide-react";

import type { FileNode } from "@/types";
import { useExplorerStore } from "@/store/explorerStore";
import { cn } from "@/lib/utils";

const MONO = "'DM Mono', ui-monospace, monospace";

/** Build the ancestor chain (root → … → current) for the current folder. */
function buildCrumbs(currentFolderId: string, nodes: FileNode[]): FileNode[] {
  if (currentFolderId === "root") return [];
  const chain: FileNode[] = [];
  let current: FileNode | undefined = nodes.find(
    (n) => n.id === currentFolderId,
  );
  const guard = new Set<string>();
  while (current && !guard.has(current.id)) {
    guard.add(current.id);
    chain.unshift(current);
    const parentId: string | null = current.parentId;
    current = parentId ? nodes.find((n) => n.id === parentId) : undefined;
  }
  return chain;
}

export function Breadcrumbs() {
  const nodes = useExplorerStore((s) => s.nodes);
  const currentFolderId = useExplorerStore((s) => s.currentFolderId);
  const navigateTo = useExplorerStore((s) => s.navigateTo);

  const crumbs = useMemo(
    () => buildCrumbs(currentFolderId, nodes),
    [currentFolderId, nodes],
  );

  const crumbClass =
    "shrink-0 rounded-[3px] px-1 py-0.5 text-[11px] transition-colors hover:bg-accent hover:text-foreground";

  return (
    <div
      className="flex items-center gap-0.5 overflow-x-auto border-b border-border bg-background-secondary px-3 py-1.5"
      style={{ fontFamily: MONO }}
    >
      <button
        type="button"
        onClick={() => navigateTo("root")}
        className={cn(
          crumbClass,
          currentFolderId === "root"
            ? "text-foreground"
            : "text-muted-foreground",
        )}
      >
        root
      </button>
      {crumbs.map((node, idx) => {
        const isLast = idx === crumbs.length - 1;
        return (
          <span key={node.id} className="flex shrink-0 items-center gap-0.5">
            <ChevronRight className="h-3 w-3 shrink-0 text-muted-foreground" />
            <button
              type="button"
              onClick={() => navigateTo(node.id)}
              className={cn(
                crumbClass,
                isLast ? "text-foreground" : "text-muted-foreground",
              )}
            >
              {node.name}
            </button>
          </span>
        );
      })}
    </div>
  );
}