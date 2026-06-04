// State store — manages all explorer state with manual localStorage
// persistence to avoid SSR hydration issues.
import { create } from "zustand";

import type { FileNode } from "@/types";

export type ViewMode = "grid" | "list";
export type SortMode = "folders-first" | "name-asc" | "name-desc" | "type";

export interface HistoryEntry {
  folderId: string;
  searchQuery: string;
}

interface ExplorerState {
  nodes: FileNode[];
  expandedIds: string[];
  selectedId: string | null;
  focusedId: string | null;
  currentFolderId: string;
  historyStack: HistoryEntry[];
  historyPos: number;
  viewMode: ViewMode;
  sortMode: SortMode;
  searchQuery: string;
  projectName: string;
  sidebarWidth: number;
  addItemModalOpen: boolean;
  addItemModalParentId: string;
  contextMenu: { x: number; y: number; nodeId: string } | null;

  setNodes: (nodes: FileNode[], name: string) => void;
  resetNavigation: () => void;
  toggleExpand: (id: string) => void;
  expandAll: () => void;
  collapseAll: () => void;
  selectNode: (id: string | null) => void;
  setFocusedId: (id: string | null) => void;
  revealFile: (id: string) => void;
  navigateTo: (id: string) => void;
  goBack: () => void;
  goForward: () => void;
  goUp: () => void;
  addNode: (node: FileNode) => void;
  deleteNode: (id: string) => void;
  renameNode: (id: string, newName: string) => void;
  setViewMode: (mode: ViewMode) => void;
  setSortMode: (mode: SortMode) => void;
  setSearchQuery: (query: string) => void;
  setSidebarWidth: (width: number) => void;
  openAddItemModal: (parentId: string) => void;
  closeAddItemModal: () => void;
  openContextMenu: (x: number, y: number, nodeId: string) => void;
  closeContextMenu: () => void;
}

type PersistedSlice = Pick<
  ExplorerState,
  | "nodes"
  | "expandedIds"
  | "currentFolderId"
  | "historyStack"
  | "historyPos"
  | "viewMode"
  | "sortMode"
  | "projectName"
  | "sidebarWidth"
>;

const STORAGE_KEY = "file-explorer-storage";

function uniqueAppend(list: string[], id: string): string[] {
  return list.includes(id) ? list : [...list, id];
}

function topLevelFolderIds(nodes: FileNode[]): string[] {
  return nodes
    .filter((n) => n.type === "folder" && n.parentId === null)
    .map((n) => n.id);
}

function expandAncestors(
  nodes: FileNode[],
  expandedIds: string[],
  id: string,
): string[] {
  let next = id === "root" ? expandedIds : uniqueAppend(expandedIds, id);
  let current = nodes.find((n) => n.id === id);
  const guard = new Set<string>();

  while (current?.parentId && !guard.has(current.parentId)) {
    guard.add(current.parentId);
    next = uniqueAppend(next, current.parentId);
    current = nodes.find((n) => n.id === current!.parentId);
  }

  return next;
}

function normalizeHistory(input: unknown): HistoryEntry[] {
  if (!Array.isArray(input)) return [{ folderId: "root", searchQuery: "" }];
  return input.map((entry) => {
    if (typeof entry === "string") return { folderId: entry, searchQuery: "" };
    const maybeEntry = entry as Partial<HistoryEntry>;
    return {
      folderId: maybeEntry.folderId ?? "root",
      searchQuery: maybeEntry.searchQuery ?? "",
    };
  });
}

function isFileNode(value: unknown): value is FileNode {
  const node = value as Partial<FileNode> & { children?: unknown };
  return (
    typeof node.id === "string" &&
    typeof node.name === "string" &&
    (node.type === "file" || node.type === "folder") &&
    (typeof node.parentId === "string" || node.parentId === null) &&
    node.children === undefined &&
    (node.type === "folder" ? node.id.startsWith("f:") : node.id.startsWith("fi:"))
  );
}

// ── PERSISTENCE ──
//
// We deliberately read localStorage synchronously here at module scope instead
// of using Zustand's `persist` middleware. The `persist` middleware rehydrates
// asynchronously AFTER the first render; under SSR that first render happens on
// the server where `localStorage` does not exist, so the store boots empty,
// the app fires its "no nodes → fetch from API" effect, and the persisted tree
// is clobbered before rehydration ever runs.
//
// A synchronous read sidesteps that race entirely: on the server `window` is
// undefined so we return null and start empty, while on the client this runs
// BEFORE any React rendering, so the store is already populated the first time
// a component reads it — no async rehydration, no flash, no spurious refetch.
function loadFromStorage(): Partial<PersistedSlice> | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<PersistedSlice>;
    return parsed && typeof parsed === "object" ? parsed : null;
  } catch {
    return null;
  }
}

function saveToStorage(slice: PersistedSlice): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(slice));
  } catch {
    // ignore quota / serialization failures
  }
}

const saved = loadFromStorage();

const savedNodes =
  Array.isArray(saved?.nodes) && saved!.nodes.every(isFileNode)
    ? (saved!.nodes as FileNode[])
    : [];

export const useExplorerStore = create<ExplorerState>()((set, get) => {
  // Persist a snapshot of every durable field. This is always called AFTER the
  // relevant `set(...)` so that `get()` returns the already-updated state — if
  // we read `get()` before `set`, we would persist the stale pre-mutation
  // values and lose the change on the next reload.
  const persist = () => {
    const s = get();
    saveToStorage({
      nodes: s.nodes,
      expandedIds: s.expandedIds,
      currentFolderId: s.currentFolderId,
      historyStack: s.historyStack,
      historyPos: s.historyPos,
      viewMode: s.viewMode,
      sortMode: s.sortMode,
      projectName: s.projectName,
      sidebarWidth: s.sidebarWidth,
    });
  };

  return {
    nodes: savedNodes,
    expandedIds: Array.isArray(saved?.expandedIds) ? saved!.expandedIds! : [],
    selectedId: null,
    focusedId: null,
    currentFolderId: saved?.currentFolderId ?? "root",
    historyStack: normalizeHistory(saved?.historyStack),
    historyPos: saved?.historyPos ?? 0,
    viewMode: saved?.viewMode ?? "grid",
    sortMode: saved?.sortMode ?? "folders-first",
    searchQuery: "",
    projectName: saved?.projectName ?? "",
    sidebarWidth: saved?.sidebarWidth ?? 240,
    addItemModalOpen: false,
    addItemModalParentId: "root",
    contextMenu: null,

    // ── SETUP ──
    setNodes: (nodes, name) => {
      set({
        nodes,
        projectName: name,
        expandedIds: topLevelFolderIds(nodes),
        currentFolderId: "root",
        historyStack: [{ folderId: "root", searchQuery: "" }],
        historyPos: 0,
        selectedId: null,
        focusedId: null,
        searchQuery: "",
      });
      persist();
    },

    resetNavigation: () => {
      const nodes = get().nodes;
      set({
        expandedIds: topLevelFolderIds(nodes),
        currentFolderId: "root",
        historyStack: [{ folderId: "root", searchQuery: "" }],
        historyPos: 0,
        selectedId: null,
        focusedId: null,
        searchQuery: "",
      });
      persist();
    },

    // ── TREE STATE ──
    toggleExpand: (id) => {
      const expandedIds = get().expandedIds;
      set({
        expandedIds: expandedIds.includes(id)
          ? expandedIds.filter((x) => x !== id)
          : [...expandedIds, id],
      });
      persist();
    },

    expandAll: () => {
      set({
        expandedIds: get()
          .nodes.filter((n) => n.type === "folder")
          .map((n) => n.id),
      });
      persist();
    },

    collapseAll: () => {
      set({ expandedIds: [] });
      persist();
    },

    selectNode: (id) => set({ selectedId: id }),

    setFocusedId: (id) => set({ focusedId: id }),

    // ── NAVIGATION ──
    revealFile: (id) => {
      const { nodes, currentFolderId, searchQuery } = get();
      const node = nodes.find((n) => n.id === id);
      if (!node || node.type !== "file") return;
      const folderId = node.parentId ?? "root";
      // Navigate the main panel to the file's parent folder if we're not
      // already there (also clears any active search), then select it.
      if (currentFolderId !== folderId || searchQuery) {
        get().navigateTo(folderId);
      }
      set({ selectedId: id });
    },

    navigateTo: (id) => {
      const { historyStack, historyPos, searchQuery, nodes, expandedIds } =
        get();
      const updatedStack = historyStack.slice();
      updatedStack[historyPos] = {
        ...updatedStack[historyPos],
        searchQuery,
      };

      // Walk the target's ancestor chain and expand each parent so the newly
      // active folder is actually visible in the sidebar tree. `expandAncestors`
      // returns a brand-new array (never a mutation of `expandedIds`) — Zustand
      // does reference-equality checks, so mutating the existing array in place
      // would skip the re-render and leave the tree visually stale.
      const nextExpanded = expandAncestors(nodes, expandedIds, id);

      if (updatedStack[historyPos].folderId === id) {
        set({ historyStack: updatedStack, expandedIds: nextExpanded, searchQuery: "" });
        persist();
        return;
      }

      const newStack = updatedStack.slice(0, historyPos + 1);
      newStack.push({ folderId: id, searchQuery: "" });
      set({
        historyStack: newStack,
        historyPos: newStack.length - 1,
        currentFolderId: id,
        selectedId: null,
        searchQuery: "",
        expandedIds: nextExpanded,
      });
      persist();
    },

    goBack: () => {
      const { historyPos, historyStack } = get();
      if (historyPos <= 0) return;
      const newPos = historyPos - 1;
      const entry = historyStack[newPos];
      set({
        historyPos: newPos,
        currentFolderId: entry.folderId,
        searchQuery: entry.searchQuery,
        selectedId: null,
      });
      persist();
    },

    goForward: () => {
      const { historyPos, historyStack } = get();
      if (historyPos >= historyStack.length - 1) return;
      const newPos = historyPos + 1;
      const entry = historyStack[newPos];
      set({
        historyPos: newPos,
        currentFolderId: entry.folderId,
        searchQuery: entry.searchQuery,
        selectedId: null,
      });
      persist();
    },

    goUp: () => {
      const { currentFolderId, nodes } = get();
      if (currentFolderId === "root") return;
      const folder = nodes.find((n) => n.id === currentFolderId);
      get().navigateTo(folder?.parentId ?? "root");
    },

    // ── NODE MUTATIONS ──
    addNode: (node) => {
      set((state) => ({
        nodes: [...state.nodes, node],
        expandedIds: node.parentId
          ? expandAncestors(state.nodes, state.expandedIds, node.parentId)
          : state.expandedIds,
      }));
      persist();
    },

    deleteNode: (id) => {
      const { nodes, selectedId, currentFolderId } = get();
      // Collect the node plus every descendant via a breadth-first walk: pop an
      // id, mark it deleted, then enqueue its direct children. We MUST remove
      // the whole subtree — deleting only the target would leave its children
      // pointing at a `parentId` that no longer exists (orphans that can never
      // be reached or cleaned up).
      const idsToDelete = new Set<string>();
      const queue = [id];

      while (queue.length > 0) {
        const current = queue.shift()!;
        if (idsToDelete.has(current)) continue;
        idsToDelete.add(current);
        for (const node of nodes) {
          if (node.parentId === current && !idsToDelete.has(node.id)) {
            queue.push(node.id);
          }
        }
      }

      set({
        nodes: nodes.filter((n) => !idsToDelete.has(n.id)),
        expandedIds: get().expandedIds.filter((x) => !idsToDelete.has(x)),
        selectedId: selectedId && idsToDelete.has(selectedId) ? null : selectedId,
        currentFolderId: idsToDelete.has(currentFolderId) ? "root" : currentFolderId,
      });
      persist();
    },

    renameNode: (id, rawName) => {
      set((state) => {
        const node = state.nodes.find((n) => n.id === id);
        if (!node) return {};
        const newName = rawName.trim();
        if (!newName || newName === node.name) return {};

        const colon = id.indexOf(":");
        const prefix = colon >= 0 ? id.slice(0, colon + 1) : "";
        const oldPath = colon >= 0 ? id.slice(colon + 1) : id;
        const slash = oldPath.lastIndexOf("/");
        const parentPath = slash >= 0 ? oldPath.slice(0, slash) : "";
        const newPath = parentPath ? `${parentPath}/${newName}` : newName;
        const newId = `${prefix}${newPath}`;

        const idMap = new Map<string, string>([[id, newId]]);
        if (node.type === "folder") {
          const oldFolderPrefix = `${oldPath}/`;
          for (const n of state.nodes) {
            const ncolon = n.id.indexOf(":");
            const npath = n.id.slice(ncolon + 1);
            if (npath.startsWith(oldFolderPrefix)) {
              idMap.set(
                n.id,
                `${n.id.slice(0, ncolon + 1)}${newPath}/${npath.slice(oldFolderPrefix.length)}`,
              );
            }
          }
        }

        const remap = (x: string | null): string | null =>
          x !== null && idMap.has(x) ? idMap.get(x)! : x;

        return {
          nodes: state.nodes.map((n) => {
            if (n.id === id) return { ...n, id: newId, name: newName };
            if (idMap.has(n.id)) {
              return { ...n, id: idMap.get(n.id)!, parentId: remap(n.parentId) };
            }
            if (n.parentId === id) return { ...n, parentId: newId };
            return n;
          }),
          expandedIds: state.expandedIds.map((x) => idMap.get(x) ?? x),
          selectedId: remap(state.selectedId),
          focusedId: remap(state.focusedId),
          currentFolderId: idMap.get(state.currentFolderId) ?? state.currentFolderId,
          historyStack: state.historyStack.map((h) => ({
            ...h,
            folderId: idMap.get(h.folderId) ?? h.folderId,
          })),
        };
      });
      persist();
    },

    setViewMode: (mode) => {
      set({ viewMode: mode });
      persist();
    },
    setSortMode: (mode) => {
      set({ sortMode: mode });
      persist();
    },
    setSidebarWidth: (width) => {
      set({ sidebarWidth: width });
      persist();
    },
    setSearchQuery: (query) => set({ searchQuery: query }),
    openAddItemModal: (parentId) =>
      set({ addItemModalOpen: true, addItemModalParentId: parentId }),
    closeAddItemModal: () =>
      set({ addItemModalOpen: false, addItemModalParentId: "root" }),
    openContextMenu: (x, y, nodeId) => set({ contextMenu: { x, y, nodeId } }),
    closeContextMenu: () => set({ contextMenu: null }),
  };
});