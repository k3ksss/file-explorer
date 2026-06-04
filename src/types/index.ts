// Shared domain types — the canonical FileNode shape used across the explorer.
export type FileNode = {
  id: string;
  name: string;
  type: "file" | "folder";
  parentId: string | null;
};