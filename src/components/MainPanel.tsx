// MainPanel — main content area: shows the current folder's contents in grid or
// list view with sorting, search results, and the selected-file detail bar.
import { useCallback, useMemo, useState } from "react";
import {
  LayoutGrid,
  List,
  FolderSearch,
  FolderOpen,
  ChevronsUpDown,
  Plus,
} from "lucide-react";
import { toast } from "sonner";

import type { FileNode } from "@/types";
import { useExplorerStore, type SortMode } from "@/store/explorerStore";
import { cn } from "@/lib/utils";
import { Breadcrumbs } from "@/components/Breadcrumbs";
import { GridCard, ListRow } from "@/components/MainPanelItems";
import { FileDetailBar } from "@/components/FileDetailBar";

const MONO = "'DM Mono', ui-monospace, monospace";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";

const SORT_LABELS: Record<SortMode, string> = {
  "folders-first": "Folders first",
  "name-asc": "Name A→Z",
  "name-desc": "Name Z→A",
  type: "By type",
};

/** File extension (without dot), or empty string. */
function extensionOf(node: FileNode): string {
  if (node.type === "folder") return "";
  const idx = node.name.lastIndexOf(".");
  return idx > 0 ? node.name.slice(idx + 1).toLowerCase() : "";
}

function sortNodes(list: FileNode[], mode: SortMode): FileNode[] {
  const copy = [...list];
  switch (mode) {
    case "name-asc":
      return copy.sort((a, b) => a.name.localeCompare(b.name));
    case "name-desc":
      return copy.sort((a, b) => b.name.localeCompare(a.name));
    case "type":
      return copy.sort((a, b) => {
        if (a.type !== b.type) return a.type === "folder" ? -1 : 1;
        const ea = extensionOf(a);
        const eb = extensionOf(b);
        if (ea !== eb) return ea.localeCompare(eb);
        return a.name.localeCompare(b.name);
      });
    case "folders-first":
    default:
      return copy.sort((a, b) => {
        if (a.type !== b.type) return a.type === "folder" ? -1 : 1;
        return a.name.localeCompare(b.name);
      });
  }
}

export function MainPanel() {
  const nodes = useExplorerStore((s) => s.nodes);
  const currentFolderId = useExplorerStore((s) => s.currentFolderId);
  const selectedId = useExplorerStore((s) => s.selectedId);
  const searchQuery = useExplorerStore((s) => s.searchQuery);
  const viewMode = useExplorerStore((s) => s.viewMode);
  const sortMode = useExplorerStore((s) => s.sortMode);
  const expandedIds = useExplorerStore((s) => s.expandedIds);

  const setViewMode = useExplorerStore((s) => s.setViewMode);
  const setSortMode = useExplorerStore((s) => s.setSortMode);
  const selectNode = useExplorerStore((s) => s.selectNode);
  const navigateTo = useExplorerStore((s) => s.navigateTo);
  const deleteNode = useExplorerStore((s) => s.deleteNode);
  const openAddItemModal = useExplorerStore((s) => s.openAddItemModal);

  const [status, setStatus] = useState("ready");

  const query = searchQuery.trim().toLowerCase();
  const isSearching = query.length > 0;

  const items = useMemo(() => {
    const base = isSearching
      ? nodes.filter(
          (n) =>
            n.name.toLowerCase().includes(query) ||
            n.id.toLowerCase().includes(query),
        )
      : nodes.filter((n) =>
          currentFolderId === "root"
            ? n.parentId === null
            : n.parentId === currentFolderId,
        );
    return sortNodes(base, sortMode);
  }, [nodes, isSearching, query, currentFolderId, sortMode]);

  const handleActivate = useCallback((node: FileNode) => {
    if (node.type === "folder") {
      navigateTo(node.id);
      setStatus("ready");
    } else {
      selectNode(node.id);
      setStatus(node.name);
    }
  }, [navigateTo, selectNode]);

  const handleDelete = useCallback((node: FileNode) => {
    deleteNode(node.id);
    setStatus(`deleted: ${node.name}`);
    toast.success(`Deleted ${node.name}`);
  }, [deleteNode]);

  return (
    <div className="flex h-full flex-col bg-background-secondary">
      {/* Breadcrumb trail */}
      <Breadcrumbs />

      {/* Sub-toolbar */}
      <div className="flex items-center justify-between border-b border-border px-3 py-2">
        <DropdownMenu>
          <DropdownMenuTrigger className="flex items-center gap-1.5 rounded-md border border-border bg-background px-2.5 py-1 text-xs text-foreground transition-colors hover:bg-accent">
            <ChevronsUpDown className="h-3.5 w-3.5 text-muted-foreground" />
            {SORT_LABELS[sortMode]}
          </DropdownMenuTrigger>
          <DropdownMenuContent align="start" className="w-40">
            <DropdownMenuRadioGroup
              value={sortMode}
              onValueChange={(v) => setSortMode(v as SortMode)}
            >
              {(Object.keys(SORT_LABELS) as SortMode[]).map((mode) => (
                <DropdownMenuRadioItem key={mode} value={mode}>
                  {SORT_LABELS[mode]}
                </DropdownMenuRadioItem>
              ))}
            </DropdownMenuRadioGroup>
          </DropdownMenuContent>
        </DropdownMenu>

        <div className="flex items-center gap-1">
          <button
            type="button"
            aria-label="Grid view"
            onClick={() => setViewMode("grid")}
            className={cn(
              "flex h-7 w-7 items-center justify-center rounded-md transition-colors",
              viewMode === "grid"
                ? "bg-primary/10 text-primary"
                : "text-muted-foreground hover:bg-accent hover:text-foreground",
            )}
          >
            <LayoutGrid className="h-4 w-4" />
          </button>
          <button
            type="button"
            aria-label="List view"
            onClick={() => setViewMode("list")}
            className={cn(
              "flex h-7 w-7 items-center justify-center rounded-md transition-colors",
              viewMode === "list"
                ? "bg-primary/10 text-primary"
                : "text-muted-foreground hover:bg-accent hover:text-foreground",
            )}
          >
            <List className="h-4 w-4" />
          </button>
        </div>
      </div>

      {/* Content */}
      <div className="flex-1 overflow-auto p-3">
        {items.length === 0 ? (
          isSearching ? (
            <div className="flex h-full flex-col items-center justify-center gap-2 text-muted-foreground">
              <FolderSearch className="h-8 w-8" />
              <p className="text-sm">No results</p>
            </div>
          ) : (
            <div className="flex h-full flex-col items-center justify-center gap-3 text-muted-foreground">
              <FolderOpen className="h-12 w-12 opacity-40" />
              <p className="text-sm">this folder is empty</p>
              <button
                type="button"
                onClick={() => openAddItemModal(currentFolderId)}
                className="flex items-center gap-1 rounded-md border border-accent-blue/40 bg-accent-blue/10 px-2.5 py-1 text-xs font-medium text-accent-blue transition-colors hover:bg-accent-blue/20"
              >
                <Plus className="h-3.5 w-3.5" />
                new item
              </button>
            </div>
          )
        ) : viewMode === "grid" ? (
          <div
            className="grid gap-2.5"
            style={{ gridTemplateColumns: "repeat(auto-fill, minmax(96px, 1fr))" }}
          >
            {items.map((node) => (
              <GridCard
                key={node.id}
                node={node}
                isSelected={selectedId === node.id}
                isExpanded={expandedIds.includes(node.id)}
                onActivate={handleActivate}
                onDelete={handleDelete}
              />
            ))}
          </div>
        ) : (
          <div className="flex flex-col">
            {items.map((node, idx) => (
              <ListRow
                key={node.id}
                node={node}
                isSelected={selectedId === node.id}
                isExpanded={expandedIds.includes(node.id)}
                striped={idx % 2 === 1}
                isSearching={isSearching}
                onActivate={handleActivate}
                onDelete={handleDelete}
              />
            ))}
          </div>
        )}
      </div>

      {/* Selected-file detail bar (hidden unless a file is selected) */}
      <FileDetailBar />

      {/* Status bar */}
      <div
        className="flex h-7 items-center justify-between border-t border-border bg-background-primary px-3 text-[10px] text-muted-foreground"
        style={{ fontFamily: MONO }}
      >
        <span className="flex items-center gap-1.5 truncate">
          {status}
        </span>
        <span className="shrink-0 tabular-nums">
          {items.length} {items.length === 1 ? "item" : "items"}
        </span>
      </div>
    </div>
  );
}