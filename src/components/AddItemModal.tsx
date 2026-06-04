// AddItemModal — dialog for creating a new file or folder under a chosen parent.
import { useState, useRef, useEffect } from "react";
import { File, Folder } from "lucide-react";
import { toast } from "sonner";

import type { FileNode } from "@/types";
import { useExplorerStore } from "@/store/explorerStore";
import { validateNodeName } from "@/lib/validateName";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";

/** Strip the "f:" / "fi:" id prefix to recover the node's path. */
function nodePathById(id: string): string {
  const idx = id.indexOf(":");
  return idx >= 0 ? id.slice(idx + 1) : id;
}

export function AddItemModal() {
  const open = useExplorerStore((s) => s.addItemModalOpen);
  const parentFolderId = useExplorerStore((s) => s.addItemModalParentId);
  const nodes = useExplorerStore((s) => s.nodes);
  const addNode = useExplorerStore((s) => s.addNode);
  const navigateTo = useExplorerStore((s) => s.navigateTo);
  const closeAddItemModal = useExplorerStore((s) => s.closeAddItemModal);

  const [itemType, setItemType] = useState<"file" | "folder">("file");
  const [name, setName] = useState("");
  const [error, setError] = useState<string | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  // Reset state when modal opens
  useEffect(() => {
    if (open) {
      setItemType("file");
      setName("");
      setError(null);
      const t = setTimeout(() => inputRef.current?.focus(), 50);
      return () => clearTimeout(t);
    }
  }, [open]);

  // Escape key closes modal
  useEffect(() => {
    if (!open) return;
    const handler = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        closeAddItemModal();
      }
    };
    window.addEventListener("keydown", handler);
    return () => window.removeEventListener("keydown", handler);
  }, [open, closeAddItemModal]);

  if (!open) return null;

  const handleSubmit = () => {
    const trimmed = name.trim();
    const isFolder = itemType === "folder";

    // The new node's parent: root-level items use a null parentId.
    const newParentId = parentFolderId === "root" ? null : parentFolderId;

    // Siblings = existing nodes that share the same parent.
    const siblingNames = nodes
      .filter((n) => n.parentId === newParentId)
      .map((n) => n.name);

    const validationError = validateNodeName(trimmed, siblingNames);
    if (validationError) {
      setError(validationError);
      return;
    }

    const cleanName = trimmed;
    const parentPath =
      parentFolderId === "root" ? "" : nodePathById(parentFolderId);
    const fullPath = parentPath ? `${parentPath}/${cleanName}` : cleanName;
    const id = isFolder ? `f:${fullPath}` : `fi:${fullPath}`;

    const newNode: FileNode = {
      id,
      name: cleanName,
      type: isFolder ? "folder" : "file",
      // Root-level items must use a null parentId — the tree and grid both
      // identify top-level nodes by `parentId === null`, not the "root" string.
      parentId: newParentId,
    };

    addNode(newNode);

    // addNode already expands every ancestor folder. Navigate the main panel
    // into the parent folder so the new item is visible in tree and grid.
    navigateTo(parentFolderId);

    toast.success(`Added ${cleanName}`);
    closeAddItemModal();
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/60"
      onClick={(e) => {
        if (e.target === e.currentTarget) closeAddItemModal();
      }}
    >
      <div className="w-80 rounded-lg border border-border bg-card p-5 shadow-xl">
        <h3 className="text-sm font-semibold text-card-foreground">new item</h3>

        <div className="mt-4 space-y-3">
          {/* Type toggle */}
          <div className="flex gap-2">
            <button
              type="button"
              onClick={() => setItemType("file")}
              className={cn(
                "flex flex-1 items-center justify-center gap-1.5 rounded-md border px-2 py-1.5 text-xs transition-colors",
                itemType === "file"
                  ? "border-primary bg-primary/10 text-primary"
                  : "border-border text-muted-foreground hover:bg-accent",
              )}
            >
              <File className="h-3.5 w-3.5" />
              file
            </button>
            <button
              type="button"
              onClick={() => setItemType("folder")}
              className={cn(
                "flex flex-1 items-center justify-center gap-1.5 rounded-md border px-2 py-1.5 text-xs transition-colors",
                itemType === "folder"
                  ? "border-primary bg-primary/10 text-primary"
                  : "border-border text-muted-foreground hover:bg-accent",
              )}
            >
              <Folder className="h-3.5 w-3.5" />
              folder
            </button>
          </div>

          {/* Name input */}
          <div>
            <input
              ref={inputRef}
              type="text"
              value={name}
              maxLength={255}
              onChange={(e) => {
                setName(e.target.value);
                // Error disappears as soon as the user starts typing again.
                if (error) setError(null);
              }}
              onKeyDown={(e) => {
                if (e.key === "Enter") handleSubmit();
              }}
              placeholder="name"
              className="w-full rounded-md border border-border bg-background px-2.5 py-1.5 text-sm text-foreground outline-none ring-ring transition-shadow placeholder:text-muted-foreground focus:ring-1"
              style={{ fontFamily: "'DM Mono', ui-monospace, monospace" }}
            />

            {/* Character counter (right-aligned, 10px DM Mono) */}
            <div
              className={cn(
                "mt-1 text-right transition-colors",
                name.length >= 240
                  ? "text-destructive"
                  : name.length >= 200
                    ? "text-amber-500"
                    : "text-muted-foreground",
              )}
              style={{ fontFamily: "'DM Mono', ui-monospace, monospace", fontSize: "10px" }}
            >
              {name.length} / 255
            </div>

            {/* Validation error (one at a time, small red text) */}
            {error && (
              <p className="mt-1 text-xs text-destructive">{error}</p>
            )}
          </div>
        </div>

        <div className="mt-5 flex justify-end gap-2">
          <Button
            type="button"
            variant="ghost"
            size="sm"
            onClick={closeAddItemModal}
          >
            Cancel
          </Button>
          <Button type="button" size="sm" onClick={handleSubmit}>
            Create
          </Button>
        </div>
      </div>
    </div>
  );
}
