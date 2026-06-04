// FileIcon — resolves a colored icon + exact hex color + short uppercase label
// ("chip" metadata) for each file type, and folder shapes for directory nodes.
//
// Chip design system: every node maps to a Lucide icon plus one color drawn
// from the fixed palette below, so related file kinds stay visually consistent
// (e.g. all TypeScript is BLUE, all stylesheets GREEN, all docs PURPLE).
import {
  Folder,
  FolderOpen,
  File,
  FileCode,
  Palette,
  Globe,
  Braces,
  BookOpen,
  BookMarked,
  Lock,
  AlertCircle,
  Settings,
  Settings2,
  Code2,
  Terminal,
  Cpu,
  Package,
  GitCommit,
  type LucideIcon,
} from "lucide-react";

/** A resolved icon + color + short uppercase label for a file node. */
export type FileMeta = {
  Icon: LucideIcon;
  /** Exact hex color, applied via inline `style={{ color }}`. */
  color: string;
  /** Short uppercase badge label, e.g. "TS", "JSON", "DIR". */
  label: string;
};

const GRAY = "#888780";
const BLUE = "#378ADD";
const YELLOW = "#EAB308";
const GREEN = "#1D9E75";
const ORANGE = "#D85A30";
const PINK = "#D4537E";
const PURPLE = "#7F77DD";
const LOCK_GREEN = "#639922";
const RED = "#E24B4A";
const AMBER = "#EF9F27";

/** Lowercased file extension without the dot, or "" when none. */
function extOf(name: string): string {
  const idx = name.lastIndexOf(".");
  return idx > 0 ? name.slice(idx + 1).toLowerCase() : "";
}

/**
 * Resolve the icon, exact hex color, and short label for a node.
 * Specific filenames win over generic extension rules.
 */
export function getFileMeta(
  name: string,
  type: "file" | "folder",
  isExpanded = false,
): FileMeta {
  // Matching runs most-specific → most-generic and returns on the first hit:
  // 1) folders, 2) exact filenames (tsconfig.json, package.json, ...),
  // 3) config/dotfiles, 4) shell/run scripts & build info, 5) the generic
  // extension switch. Ordering matters — e.g. `package.json` must win over the
  // plain `.json` rule below it.
  if (type === "folder") {
    return {
      Icon: isExpanded ? FolderOpen : Folder,
      color: AMBER,
      label: "DIR",
    };
  }

  const lower = name.toLowerCase();
  const ext = extOf(lower);
  const labelFor = (fallback: string) => (ext ? ext.toUpperCase() : fallback);

  // --- Specific filenames (highest priority) ---
  if (lower === "tsconfig.json")
    return { Icon: Settings, color: BLUE, label: "JSON" };
  if (lower === "package.json")
    return { Icon: Package, color: PINK, label: "JSON" };
  if (lower === "readme.md")
    return { Icon: BookMarked, color: PURPLE, label: "MD" };
  if (lower === "yarn.lock")
    return { Icon: GitCommit, color: LOCK_GREEN, label: "LOCK" };

  // --- Config / dotfiles ---
  if (
    lower === ".editorconfig" ||
    lower === ".prettierrc" ||
    lower === ".gitignore"
  )
    return { Icon: Settings2, color: GRAY, label: "CONFIG" };

  // --- Shell / run scripts ---
  if (lower === "run" || lower === "bin/run" || ext === "cmd" || ext === "sh")
    return { Icon: Terminal, color: PURPLE, label: labelFor("RUN") };

  // --- Build info ---
  if (lower.endsWith(".tsbuildinfo"))
    return { Icon: Cpu, color: BLUE, label: "BUILD" };

  // --- Generic by extension ---
  switch (ext) {
    case "ts":
    case "tsx":
      return { Icon: FileCode, color: BLUE, label: ext.toUpperCase() };
    case "js":
    case "jsx":
      return { Icon: FileCode, color: YELLOW, label: ext.toUpperCase() };
    case "css":
    case "scss":
      return { Icon: Palette, color: GREEN, label: ext.toUpperCase() };
    case "html":
      return { Icon: Globe, color: ORANGE, label: "HTML" };
    case "json":
      return { Icon: Braces, color: PINK, label: "JSON" };
    case "md":
    case "mdx":
      return { Icon: BookOpen, color: PURPLE, label: ext.toUpperCase() };
    case "lock":
      return { Icon: Lock, color: LOCK_GREEN, label: "LOCK" };
    case "log":
      return { Icon: AlertCircle, color: RED, label: "LOG" };
    case "xml":
      return { Icon: Code2, color: GRAY, label: "XML" };
    default:
      return { Icon: File, color: GRAY, label: labelFor("FILE") };
  }
}