// TreeNode — recursive sidebar tree component, memoized to prevent sibling
// re-renders when unrelated parts of the explorer state change.
import { memo, useMemo, useState, type MouseEvent } from "react";
import { ChevronRight, Plus, Trash2 } from "lucide-react";
import { toast } from "sonner";

import type { FileNode } from "@/types";
import { useExplorerStore } from "@/store/explorerStore";
import { getFileMeta } from "@/lib/fileIcons";
import { validateNodeName } from "@/lib/validateName";
import { InlineEditInput } from "@/components/InlineEditInput";
import { cn } from "@/lib/utils";

const MONO = "'DM Mono', ui-monospace, monospace";

type TreeNodeProps = {
  node: FileNode;
  depth: number;
};

function matchesSearch(node: FileNode, query: string): boolean {
  if (!query.trim()) return false;
  const q = query.trim().toLowerCase();
  return (
    node.name.toLowerCase().includes(q) || node.id.toLowerCase().includes(q)
  );
}

function TreeNodeImpl({ node, depth }: TreeNodeProps) {
  const nodes = useExplorerStore((s) => s.nodes);
  // Boolean selectors keep re-renders scoped to the node that actually
  // changed, so React.memo stays effective for sibling nodes.
  const isExpanded = useExplorerStore((s) => s.expandedIds.includes(node.id));
  const isSelected = useExplorerStore((s) => s.selectedId === node.id);
  const isFocused = useExplorerStore((s) => s.focusedId === node.id);
  const isMatch = useExplorerStore((s) => matchesSearch(node, s.searchQuery));
  const toggleExpand = useExplorerStore((s) => s.toggleExpand);
  const revealFile = useExplorerStore((s) => s.revealFile);
  const setFocusedId = useExplorerStore((s) => s.setFocusedId);
  const navigateTo = useExplorerStore((s) => s.navigateTo);
  const deleteNode = useExplorerStore((s) => s.deleteNode);
  const renameNode = useExplorerStore((s) => s.renameNode);
  const openAddItemModal = useExplorerStore((s) => s.openAddItemModal);
  const openContextMenu = useExplorerStore((s) => s.openContextMenu);

  const [isRenaming, setIsRenaming] = useState(false);

  const isFolder = node.type === "folder";

  const children = useMemo(
    () =>
      nodes
        .filter((n) => n.parentId === node.id)
        .sort((a, b) => {
          if (a.type !== b.type) return a.type === "folder" ? -1 : 1;
          return a.name.localeCompare(b.name);
        }),
    [nodes, node.id],
  );

  const { Icon, color } = getFileMeta(node.name, node.type, isExpanded);

  const handleClick = () => {
    setFocusedId(node.id);
    if (isFolder) {
      toggleExpand(node.id);
      navigateTo(node.id);
    } else {
      revealFile(node.id);
    }
  };

  const handleAddItem = () => {
    openAddItemModal(node.id);
    if (!isExpanded) toggleExpand(node.id);
  };

  const handleDelete = () => {
    deleteNode(node.id);
    toast.success(`Deleted ${node.name}`);
  };

  const siblingNames = useMemo(
    () =>
      nodes
        .filter((n) => n.parentId === node.parentId && n.id !== node.id)
        .map((n) => n.name),
    [nodes, node.parentId, node.id],
  );

  const stop = (e: MouseEvent) => e.stopPropagation();

  return (
    <div>
      <div
        onClick={handleClick}
        onContextMenu={(e) => {
          e.preventDefault();
          openContextMenu(e.clientX, e.clientY, node.id);
        }}
        style={{ paddingLeft: depth * 12 + 8 }}
        className={cn(
          "group relative flex h-[26px] w-full min-w-0 cursor-pointer select-none items-center gap-1.5 overflow-hidden rounded-[4px] border-l-2 border-transparent pr-1.5 text-sidebar-foreground transition-all duration-150 ease-out",
          isFolder ? "hover:bg-sidebar-accent" : "hover:bg-accent-blue/10",
          isSelected &&
            "border-accent-blue bg-accent-blue/10 text-accent-blue",
          isFocused &&
            !isSelected &&
            "bg-accent-blue/5 ring-1 ring-inset ring-accent-blue/40",
          isMatch &&
            !isSelected &&
            "bg-accent-amber/15 text-foreground ring-1 ring-accent-amber/40",
        )}
      >
        {isFolder ? (
          <ChevronRight
            className={cn(
              "h-3.5 w-3.5 shrink-0 text-muted-foreground transition-transform duration-150 ease-out",
              isExpanded && "rotate-90",
            )}
          />
        ) : (
          <span className="h-3.5 w-3.5 shrink-0" />
        )}

        <Icon className="h-3.5 w-3.5 shrink-0" style={{ color }} />

        {isRenaming ? (
          <InlineEditInput
            initialValue={node.name}
            validate={(name) => validateNodeName(name, siblingNames)}
            onSubmit={(name) => {
              renameNode(node.id, name);
              setIsRenaming(false);
            }}
            onCancel={() => setIsRenaming(false)}
          />
        ) : (
          <span
            // `min-w-0` is required: a flex child defaults to min-width:auto,
            // which refuses to shrink below its text content, so without this the
            // long filename would push the row wider and shove the action
            // buttons out of view instead of truncating with an ellipsis.
            className="min-w-0 flex-1 truncate text-[12px]"
            style={{ fontFamily: MONO }}
            onDoubleClick={(e) => {
              e.stopPropagation();
              setIsRenaming(true);
            }}
          >
            {node.name}
          </span>
        )}

        {/* Folder item count badge — shown on hover */}
        {isFolder && !isRenaming && children.length > 0 && (
          <span
            className="hidden shrink-0 rounded-full bg-sidebar-border px-1.5 py-0.5 text-[9px] text-muted-foreground group-hover:inline-block"
            style={{ fontFamily: MONO }}
          >
            {children.length} {children.length === 1 ? "item" : "items"}
          </span>
        )}

        <span className="ml-auto flex shrink-0 items-center gap-0.5 opacity-0 transition-opacity group-hover:opacity-100">
          {isFolder && (
            <button
              type="button"
              aria-label="Add inside"
              onClick={(e) => {
                stop(e);
                handleAddItem();
              }}
              className="rounded p-0.5 text-muted-foreground hover:bg-sidebar-border hover:text-foreground"
            >
              <Plus className="h-3.5 w-3.5" />
            </button>
          )}
          <button
            type="button"
            aria-label="Delete"
            onClick={(e) => {
              stop(e);
              handleDelete();
            }}
            className="rounded p-0.5 text-muted-foreground hover:bg-destructive/15 hover:text-destructive"
          >
            <Trash2 className="h-3.5 w-3.5" />
          </button>
        </span>
      </div>

      {/* Recursive render: an expanded folder renders a TreeNode per child at
          depth + 1, which in turn renders its own children — the whole subtree
          is built by the component calling itself. */}
      {isFolder && isExpanded && children.length > 0 && (
        <div className="animate-fade-in">
          {children.map((child) => (
            <TreeNode key={child.id} node={child} depth={depth + 1} />
          ))}
        </div>
      )}
    </div>
  );
}

// `memo` with the default shallow prop comparison is enough here — we
// intentionally do NOT pass a custom comparator. The only props are `node`
// (a stable reference until that node actually changes) and `depth` (a number),
// so shallow equality already prevents siblings from re-rendering. Mutable
// state (expanded/selected/focused/search) is pulled in via fine-grained
// Zustand selectors, which scope re-renders to just the affected node.
export const TreeNode = memo(TreeNodeImpl);