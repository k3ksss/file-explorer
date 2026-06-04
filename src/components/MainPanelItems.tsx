// MainPanelItems — grid card and list row renderers for the main file panel.
import { memo, useEffect, useMemo, useRef, useState, type MouseEvent } from "react";
import { Trash2 } from "lucide-react";

import type { FileNode } from "@/types";
import { useExplorerStore } from "@/store/explorerStore";
import { getFileMeta } from "@/lib/fileIcons";
import { validateNodeName } from "@/lib/validateName";
import { InlineEditInput } from "@/components/InlineEditInput";
import { cn } from "@/lib/utils";

const MONO = "'DM Mono', ui-monospace, monospace";

/** Strip the "f:" / "fi:" id prefix to recover the node's full path. */
function nodePathById(id: string): string {
  const idx = id.indexOf(":");
  return idx >= 0 ? id.slice(idx + 1) : id;
}

/** Parent path of a node (everything before the last "/"), or "root". */
function parentPathOf(node: FileNode): string {
  const full = nodePathById(node.id);
  const idx = full.lastIndexOf("/");
  return idx >= 0 ? full.slice(0, idx) : "root";
}

type ItemProps = {
  node: FileNode;
  isSelected: boolean;
  isExpanded: boolean;
  onActivate: (node: FileNode) => void;
  onDelete: (node: FileNode) => void;
};

/** Shared inline-rename hook for grid/list items. */
function useRename(node: FileNode) {
  const nodes = useExplorerStore((s) => s.nodes);
  const renameNode = useExplorerStore((s) => s.renameNode);
  const [isRenaming, setIsRenaming] = useState(false);

  const siblingNames = useMemo(
    () =>
      nodes
        .filter((n) => n.parentId === node.parentId && n.id !== node.id)
        .map((n) => n.name),
    [nodes, node.parentId, node.id],
  );

  return {
    isRenaming,
    startRename: () => setIsRenaming(true),
    validate: (name: string) => validateNodeName(name, siblingNames),
    submit: (name: string) => {
      renameNode(node.id, name);
      setIsRenaming(false);
    },
    cancel: () => setIsRenaming(false),
  };
}

function GridCardImpl({
  node,
  isSelected,
  isExpanded,
  onActivate,
  onDelete,
}: ItemProps) {
  const openContextMenu = useExplorerStore((s) => s.openContextMenu);
  const rename = useRename(node);
  const { Icon, color, label } = getFileMeta(node.name, node.type, isExpanded);

  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (isSelected) {
      ref.current?.scrollIntoView({ block: "nearest", behavior: "smooth" });
    }
  }, [isSelected]);

  const stop = (e: MouseEvent) => e.stopPropagation();

  return (
    <div
      ref={ref}
      onClick={() => onActivate(node)}
      onContextMenu={(e) => {
        e.preventDefault();
        openContextMenu(e.clientX, e.clientY, node.id);
      }}
      className={cn(
        "group relative flex animate-fade-in cursor-pointer select-none flex-col items-center gap-1.5 rounded-lg border-[0.5px] border-border bg-card px-2 py-3 text-center transition-all duration-150 ease-out hover:border-muted-foreground/40 hover:bg-accent/40",
        isSelected &&
          "border-accent-blue bg-accent-blue/5 ring-2 ring-accent-blue/60",
      )}
    >
      <button
        type="button"
        aria-label="Delete"
        onClick={(e) => {
          stop(e);
          onDelete(node);
        }}
        className="absolute right-1 top-1 rounded p-0.5 text-muted-foreground opacity-0 transition-opacity hover:bg-destructive/15 hover:text-destructive group-hover:opacity-100"
      >
        <Trash2 className="h-3.5 w-3.5" />
      </button>
      <Icon className="h-7 w-7" style={{ color }} />
      {rename.isRenaming ? (
        <InlineEditInput
          initialValue={node.name}
          validate={rename.validate}
          onSubmit={rename.submit}
          onCancel={rename.cancel}
          className="w-full text-center text-[10px]"
        />
      ) : (
        <span
          className="line-clamp-2 break-all text-[10px] text-foreground"
          style={{ fontFamily: MONO }}
          onDoubleClick={(e) => {
            e.stopPropagation();
            rename.startRename();
          }}
        >
          {node.name}
        </span>
      )}
      <span
        className="text-[9px] uppercase tracking-wide text-muted-foreground"
        style={{ fontFamily: MONO }}
      >
        {label}
      </span>
    </div>
  );
}

type ListRowProps = ItemProps & { striped: boolean; isSearching: boolean };

function ListRowImpl({
  node,
  isSelected,
  isExpanded,
  striped,
  isSearching,
  onActivate,
  onDelete,
}: ListRowProps) {
  const openContextMenu = useExplorerStore((s) => s.openContextMenu);
  const rename = useRename(node);
  const { Icon, color, label } = getFileMeta(node.name, node.type, isExpanded);

  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (isSelected) {
      ref.current?.scrollIntoView({ block: "nearest", behavior: "smooth" });
    }
  }, [isSelected]);

  const stop = (e: MouseEvent) => e.stopPropagation();

  return (
    <div
      ref={ref}
      onClick={() => onActivate(node)}
      onContextMenu={(e) => {
        e.preventDefault();
        openContextMenu(e.clientX, e.clientY, node.id);
      }}
      className={cn(
        "group flex h-[30px] w-full min-w-0 animate-fade-in cursor-pointer select-none items-center gap-2 overflow-hidden rounded-[4px] px-2 transition-colors duration-150 ease-out hover:bg-accent",
        striped && !isSelected && "bg-muted/30",
        isSelected && "bg-accent-blue/10 ring-2 ring-inset ring-accent-blue/60",
      )}
    >
      <Icon className="h-3.5 w-3.5 shrink-0" style={{ color }} />
      {rename.isRenaming ? (
        <InlineEditInput
          initialValue={node.name}
          validate={rename.validate}
          onSubmit={rename.submit}
          onCancel={rename.cancel}
        />
      ) : (
        <span
          className={cn(
            "min-w-0 flex-1 truncate text-[12px]",
            isSelected ? "text-accent-blue" : "text-foreground",
          )}
          style={{ fontFamily: MONO }}
          onDoubleClick={(e) => {
            e.stopPropagation();
            rename.startRename();
          }}
        >
          {node.name}
        </span>
      )}
      {isSearching && !rename.isRenaming && (
        <span
          className="truncate text-[11px] text-muted-foreground"
          style={{ fontFamily: MONO }}
        >
          {parentPathOf(node)}
        </span>
      )}
      <span className="ml-auto flex shrink-0 items-center gap-2">
        <span
          className="text-[10px] uppercase tracking-wide text-muted-foreground"
          style={{ fontFamily: MONO }}
        >
          {label}
        </span>
        <button
          type="button"
          aria-label="Delete"
          onClick={(e) => {
            stop(e);
            onDelete(node);
          }}
          className="rounded p-0.5 text-muted-foreground opacity-0 transition-opacity hover:bg-destructive/15 hover:text-destructive group-hover:opacity-100"
        >
          <Trash2 className="h-3.5 w-3.5" />
        </button>
      </span>
    </div>
  );
}

export const GridCard = memo(GridCardImpl);
export const ListRow = memo(ListRowImpl);