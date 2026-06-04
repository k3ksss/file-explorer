// FileDetailBar — slim bar at the bottom of the main panel showing details of
// the currently selected file (icon, name, extension, path, parent).
import { X } from "lucide-react";

import type { FileNode } from "@/types";
import { useExplorerStore } from "@/store/explorerStore";
import { getFileMeta } from "@/lib/fileIcons";

const MONO = "'DM Mono', ui-monospace, monospace";

/** Strip the "f:" / "fi:" id prefix to recover the node's full path. */
function nodePathById(id: string): string {
  const idx = id.indexOf(":");
  return idx >= 0 ? id.slice(idx + 1) : id;
}

function extensionOf(name: string): string {
  const idx = name.lastIndexOf(".");
  return idx > 0 ? name.slice(idx + 1).toUpperCase() : "";
}

function Dot() {
  return <span className="shrink-0 text-border-tertiary">·</span>;
}

export function FileDetailBar() {
  const selectedId = useExplorerStore((s) => s.selectedId);
  const nodes = useExplorerStore((s) => s.nodes);
  const selectNode = useExplorerStore((s) => s.selectNode);

  const node: FileNode | undefined = nodes.find((n) => n.id === selectedId);

  // Only show for files — folders and empty selection collapse the bar.
  if (!node || node.type !== "file") return null;

  const { Icon, color } = getFileMeta(node.name, node.type);
  const ext = extensionOf(node.name);
  const fullPath = "/" + nodePathById(node.id);

  const path = nodePathById(node.id);
  const slash = path.lastIndexOf("/");
  const parentLabel = slash >= 0 ? path.slice(0, slash) : "root";

  return (
    <div
      className="flex h-9 animate-slide-up items-center gap-2 px-3.5 text-[12px]"
      style={{
        backgroundColor: "var(--color-background-primary)",
        borderTop: "0.5px solid var(--color-border-tertiary)",
      }}
    >
      <Icon className="h-[18px] w-[18px] shrink-0" style={{ color }} />

      <span
        className="shrink-0 truncate font-medium text-primary"
        style={{ fontFamily: MONO }}
      >
        {node.name}
      </span>

      {ext && (
        <>
          <Dot />
          <span className="shrink-0 uppercase tracking-wide text-muted-foreground">
            {ext}
          </span>
        </>
      )}

      <Dot />
      <span
        className="min-w-0 truncate text-muted-foreground"
        style={{ fontFamily: MONO }}
      >
        {fullPath}
      </span>

      <Dot />
      <span className="shrink-0 truncate text-muted-foreground">
        in {parentLabel}
      </span>

      <button
        type="button"
        aria-label="Dismiss file details"
        onClick={() => selectNode(null)}
        className="ml-auto flex h-5 w-5 shrink-0 items-center justify-center rounded text-muted-foreground transition-colors hover:bg-accent hover:text-foreground"
      >
        <X className="h-3.5 w-3.5" />
      </button>
    </div>
  );
}