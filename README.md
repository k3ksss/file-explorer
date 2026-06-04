# Regular — File Explorer

**Regular** is a fast, keyboard-friendly file explorer for the web. It loads a
project's file listing from a remote API, turns the flat list of paths into a
navigable tree, and lets you browse, search, sort, and edit (add / rename /
delete) the structure entirely in the browser. All edits and navigation state
persist across page reloads via `localStorage`, so the explorer always picks up
exactly where you left off — while a dedicated toolbar refresh re-pulls the
original project from the API.

---

## Features

- **Tree sidebar** with per-folder expand/collapse and expand-all / collapse-all controls
- **Back / forward / up navigation** backed by a history stack (each entry remembers its search query)
- **Search** by filename *and* full path (e.g. `src/commands` matches by path)
- **Persistent state** across page reloads via `localStorage` (tree, expansion, navigation, view, sort)
- **Add file or folder** under any parent, with live name validation
- **Delete file or folder** — cascades to every descendant so no orphans are left behind
- **Inline rename** (double-click a name) with the same validation as creation
- **Grid and list** view toggle
- **Sort** by name (A→Z / Z→A), by type, or folders-first
- **Breadcrumb trail** for the current folder, with clickable segments
- **File detail bar** that appears when a file is selected (icon, name, extension, path, parent)
- **Keyboard shortcuts** for tree navigation, search, and history
- **Right-click context menu** (copy path, add inside, open, delete)
- **Filename validation** — forbidden characters, OS-reserved names, traversal indicators, trailing periods, max length, and duplicate detection
- **Color-coded chip icons** per file type, plus folder shapes for directories

---

## Tech Stack

| Technology    | Version | Why Used                                                                       |
| ------------- | ------- | ------------------------------------------------------------------------------ |
| React         | 19      | UI library; component model + `memo`/`useMemo` for cheap re-renders             |
| TypeScript    | 5.8     | Strict static typing across the store, API layer, and components               |
| Vite          | 7       | Dev server and build tool (fast HMR, ESM-native bundling)                       |
| Tailwind CSS  | 4       | Utility-first styling via semantic design tokens in `src/styles.css`           |
| Zustand       | 5       | Tiny global store with fine-grained selectors and manual persistence           |
| Zod           | 3       | Schema validation available for runtime input checking                         |
| Lucide React  | 0.575   | Icon set used to build the color-coded file/folder chips                        |
| Sonner        | 2       | Toast notifications for create/rename/delete feedback                           |

> Built on **TanStack Start** (React Router + Start) for routing and SSR-capable rendering.

---

## Getting Started

```bash
git clone <repo>
cd file-explorer
npm install
npm run dev
```

Then open the printed local URL. Other scripts:

```bash
npm run build      # production build
npm run preview    # preview the production build
npm run lint       # eslint
npm run format     # prettier --write
```

---

## Architecture

### Data Model

The entire file system is stored as a **flat array of `FileNode` objects**, not
a nested tree. Each node points at its parent by id (`parentId`), and the root
is represented by `parentId: null`.

```ts
export type FileNode = {
  id: string;                 // "f:src" (folder) or "fi:src/index.ts" (file)
  name: string;               // display name, e.g. "index.ts"
  type: "file" | "folder";
  parentId: string | null;    // parent folder id, or null at the root
};
```

**Why flat instead of nested?**

- **O(1) mutations.** Add / delete / rename touch a single array; there's no
  recursive tree-walking to find and splice a node.
- **Trivial lookups.** "Children of X" is just `nodes.filter(n => n.parentId === X)`,
  and the children/visible lists are memoized.
- **Cheap persistence.** A flat array serializes to JSON and back without any
  tree reconstruction, which keeps the synchronous `localStorage` read fast.
- **No deep cloning.** Updating one node never requires copying an entire nested
  subtree, so React reference checks stay simple and predictable.

**Example** — the single path `src/sim/generators/random.ts` expands into **4**
`FileNode` objects (3 folders + 1 file), each linked to its parent:

```jsonc
[
  { "id": "f:src",                          "name": "src",        "type": "folder", "parentId": null },
  { "id": "f:src/sim",                      "name": "sim",        "type": "folder", "parentId": "f:src" },
  { "id": "f:src/sim/generators",           "name": "generators", "type": "folder", "parentId": "f:src/sim" },
  { "id": "fi:src/sim/generators/random.ts","name": "random.ts",  "type": "file",   "parentId": "f:src/sim/generators" }
]
```

### State Management

All explorer state lives in a single **Zustand** store (`src/store/explorerStore.ts`).
Components subscribe with fine-grained selectors so each one only re-renders when
the exact slice it reads changes.

| Field              | Purpose                                                                    |
| ------------------ | -------------------------------------------------------------------------- |
| `nodes`            | The flat `FileNode[]` representing the whole tree                          |
| `expandedIds`      | Ids of folders currently expanded in the sidebar                           |
| `selectedId`       | Id of the selected node (drives the file detail bar & highlight)           |
| `focusedId`        | Id of the keyboard-focused tree node                                       |
| `currentFolderId`  | Folder shown in the main panel (`"root"` for the top level)                |
| `historyStack`     | Navigation history entries (`{ folderId, searchQuery }`)                   |
| `historyPos`       | Current index within `historyStack` (for back/forward)                     |
| `viewMode`         | `"grid"` or `"list"`                                                       |
| `sortMode`         | `"folders-first" \| "name-asc" \| "name-desc" \| "type"`                   |
| `searchQuery`      | Active search text (session-only — **not** persisted)                      |
| `projectName`      | Name returned by the API                                                   |
| `addItemModalOpen` / `addItemModalParentId` | "+new" modal visibility and target parent          |
| `contextMenu`      | Right-click menu position + target node, or `null`                         |

**Why not Zustand's `persist` middleware?**

This app runs under TanStack Start, which renders on the **server** first. The
`persist` middleware rehydrates **asynchronously after the first render**. On the
server `localStorage` doesn't exist, so the store would boot empty, the app's
"no nodes → fetch from API" effect would fire, and the persisted tree would be
clobbered **before** rehydration ever ran — an SSR hydration race condition.

The fix is a **manual, synchronous `localStorage` read at module scope** (see
Persistence Model below), which fully populates the store *before* the first
render on the client. `searchQuery` is intentionally excluded from persistence
so reloads never restore a stale search.

### Persistence Model

Two clear tiers decide what is "the truth":

```text
F5 / page reload  ->  localStorage is the source of truth (restore exact state)
Toolbar refresh   ->  API is the source of truth (reset tree + navigation)
```

- **Reload (F5):** the store reads its snapshot from `localStorage` and the app
  skips the API call entirely. Your tree, open folders, current folder, view,
  and sort all come back exactly as they were.
- **Toolbar refresh:** explicitly re-fetches the project from the API, replaces
  `nodes`, and resets navigation/expansion back to the original state.

The key mechanism is the **synchronous module-level read**: `loadFromStorage()`
runs once when the store module is first evaluated. On the server it returns
`null` (no `window`); on the client it runs *before* React renders anything, so
`useExplorerStore` already holds the restored data the first time any component
reads it. Every mutation calls a `persist()` helper *after* its `set(...)`, so
the freshly-updated state (not the stale pre-mutation state) is what gets saved.

### API

```text
GET https://ab-file-explorer.athleticnext.workers.dev/?file=regular
```

Response shape:

```jsonc
{
  "name": "Regular",
  "filepaths": [
    "src/index.ts",
    "src/sim/generators/random.ts",
    "README.md"
  ]
}
```

`parsePathsToNodes(name, filepaths)` (`src/api/fileService.ts`) turns that flat
list of strings into the flat `FileNode[]` the store consumes:

- It walks each path segment by segment, emitting a **folder** node for each
  directory and a **file** node for the final segment.
- Folders are **de-duplicated** with a `seenFolders` set keyed by folder id, so
  a shared prefix like `src/` produces the `src` folder exactly once no matter
  how many files live under it.
- Ids are namespaced: folders use the **`f:`** prefix and files use **`fi:`**, so
  a file and folder that share a path string can never collide, and any code can
  tell a node's kind straight from its id.

**Validation.** The HTTP layer guards every failure mode explicitly — network
errors, non-`2xx` responses, and JSON parse failures each throw a descriptive
`Error`. When restoring from `localStorage`, the store runs each candidate
through an `isFileNode` runtime type guard (correct `type`, matching id prefix,
valid `parentId`) and discards anything malformed, so corrupt or outdated
storage can never crash the app. (Zod is available in the stack for schema-based
validation where richer rules are needed.)

### Component Tree

```text
App
├── Toolbar
├── SearchBar
├── Layout
│   ├── FileTree
│   │   └── TreeNode (recursive)
│   └── MainPanel
│       ├── Breadcrumb
│       ├── FileGrid / FileList
│       │   ├── FileCard
│       │   └── ListRow
│       └── FileDetailBar
├── AddItemModal
└── ContextMenu
```

### Performance Optimizations

- **`memo` on `TreeNode`** — `TreeNode` is rendered once per visible node, so a
  naive re-render would cascade through the whole tree. `memo` with the default
  shallow prop comparison is sufficient here: the only props are `node` (a stable
  reference until that node changes) and `depth` (a number), so siblings don't
  re-render when unrelated state changes. There is intentionally **no custom
  comparator** — mutable state is read via selectors instead (see below).
- **Split Zustand selectors** — every component subscribes to the smallest slice
  it needs (`s => s.expandedIds.includes(id)`, `s => s.selectedId === id`, etc.).
  This prevents the classic "one store change re-renders every subscriber"
  problem: toggling one folder only re-renders the nodes whose selected slice
  actually changed.
- **`useMemo` on children + sort** — `sortSiblings` / `flattenVisible` /
  `sortNodes` only recompute when their inputs (`nodes`, `expandedIds`,
  `sortMode`, `currentFolderId`, search query) change, not on every render.
- **Debounced search (150 ms)** — the search input updates its **local** value
  instantly (so typing is never laggy), while the **store's** `searchQuery`
  (which filters across potentially thousands of nodes) is only written 150 ms
  after typing pauses. The expensive filter re-render is kept off the keystroke path.
- **Synchronous store init** — restoring state in the store module (rather than a
  `useEffect`) means there is no empty-then-populated flash, no extra render, and
  no SSR race that would trigger a spurious API fetch.

---

## Keyboard Shortcuts

| Shortcut              | Action                                              |
| --------------------- | --------------------------------------------------- |
| `Ctrl/Cmd + F`        | Focus the search box                                |
| `↑` / `↓`             | Move focus up / down in the tree (when focused)     |
| `→`                   | Expand folder, or step into its first child         |
| `←`                   | Collapse folder, or move focus to its parent        |
| `Enter`               | Open folder / select file                            |
| `Delete`              | Delete the focused node (with confirmation)         |
| `Alt + ←`             | Navigate back in history                             |
| `Alt + →`             | Navigate forward in history                          |
| `Alt + ↑`             | Navigate up to the parent folder                     |
| Double-click name     | Start inline rename                                  |

---

## Filename Validation Rules

Applied (in priority order) to both new-item creation and inline rename. Names
are trimmed before validation.

| Rule                    | Detail                                                                   |
| ----------------------- | ------------------------------------------------------------------------ |
| Non-empty               | Name cannot be empty                                                      |
| Forbidden characters    | May not contain `< > : " / \ \| ? *`                                      |
| Reserved names          | Rejects OS-reserved names: `CON`, `PRN`, `AUX`, `NUL`, `COM1-9`, `LPT1-9` |
| No path traversal       | Name cannot be `.` or `..`                                                |
| No trailing period      | Name cannot end with `.`                                                  |
| Max length              | 255 characters or fewer                                                   |
| No duplicates           | Must be unique among siblings (case-insensitive, same parent)            |

---

## File Icon System

Each node resolves to a small **chip**: a Lucide icon, an exact hex color, and a
short uppercase label (e.g. `TS`, `JSON`, `DIR`). Related file kinds share a
color so the tree reads consistently — all TypeScript is blue, stylesheets
green, docs purple, and so on (`src/lib/fileIcons.tsx`).

**Priority matching order** (first match wins):

1. **Folders** -> folder / open-folder shape, amber
2. **Exact filenames** -> `tsconfig.json`, `package.json`, `readme.md`, `yarn.lock`
3. **Config / dotfiles** -> `.editorconfig`, `.prettierrc`, `.gitignore`
4. **Shell / run scripts & build info** -> `run`, `*.sh`, `*.cmd`, `*.tsbuildinfo`
5. **Generic by extension** -> `ts/tsx`, `js/jsx`, `css/scss`, `html`, `json`, `md`, `lock`, `log`, `xml`
6. **Fallback** -> generic file icon, gray

Ordering matters: `package.json` must be matched before the generic `.json` rule.

**Icon sizing** is contextual rather than computed from a single formula — the
same chip renders larger in the main-panel grid (~28 px) and smaller in the
dense sidebar tree (~14 px), with the uppercase extension label scaled down to
stay legible at each density.

---

## Known Limitations

- **Mutations are local only.** Add / delete / rename change the in-browser state
  and `localStorage`; they are **not** written back to the API.
- **Metadata only.** File *contents* are not viewable — the explorer shows names,
  types, paths, and icons, not the files themselves.
- **No drag and drop** for moving nodes between folders (planned).
