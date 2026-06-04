// SearchBar — debounced search input that drives node filtering in the store.
import { useEffect, useMemo, useRef, useState } from "react";
import { Search, X } from "lucide-react";

import { useExplorerStore } from "@/store/explorerStore";

/**
 * Search input with a leading icon, a clear button, and a live result count.
 * Handles its own Ctrl+F (focus) keyboard shortcut.
 */
export function SearchBar() {
  const nodes = useExplorerStore((s) => s.nodes);
  const searchQuery = useExplorerStore((s) => s.searchQuery);
  const setSearchQuery = useExplorerStore((s) => s.setSearchQuery);

  const inputRef = useRef<HTMLInputElement>(null);

  // Two-speed update: the local `value` state changes on every keystroke so the
  // input stays perfectly responsive, while the store's `searchQuery` (which
  // triggers filtering across potentially thousands of nodes) is only written
  // 150ms after typing pauses. This keeps the heavy re-render off the keystroke
  // path so the field never feels laggy.
  const [value, setValue] = useState(searchQuery);
  const debounceRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  // Keep local input in sync when the query is cleared/changed externally.
  useEffect(() => {
    setValue(searchQuery);
  }, [searchQuery]);

  const handleChange = (next: string) => {
    setValue(next);
    if (debounceRef.current) clearTimeout(debounceRef.current);
    debounceRef.current = setTimeout(() => setSearchQuery(next), 150);
  };

  const clear = () => {
    if (debounceRef.current) clearTimeout(debounceRef.current);
    setValue("");
    setSearchQuery("");
  };

  useEffect(() => () => {
    if (debounceRef.current) clearTimeout(debounceRef.current);
  }, []);

  const query = searchQuery.trim().toLowerCase();
  const isSearching = query.length > 0;
  const hasValue = value.trim().length > 0;

  const resultCount = useMemo(() => {
    if (!isSearching) return 0;
    return nodes.filter(
      (n) =>
        n.name.toLowerCase().includes(query) ||
        n.id.toLowerCase().includes(query),
    ).length;
  }, [nodes, query, isSearching]);

  useEffect(() => {
    const handler = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key === "f") {
        e.preventDefault();
        inputRef.current?.focus();
      }
    };
    window.addEventListener("keydown", handler);
    return () => window.removeEventListener("keydown", handler);
  }, []);

  return (
    <div className="flex items-center gap-2 border-b border-border bg-card/40 px-3 py-1.5">
      <div className="relative flex-1">
        <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-muted-foreground" />
        <input
          ref={inputRef}
          type="text"
          value={value}
          onChange={(e) => handleChange(e.target.value)}
          placeholder="Search by name or path... (Ctrl+F)"
          className="w-full rounded-md border border-border bg-background py-1 pl-8 pr-8 text-sm text-foreground outline-none ring-ring transition-shadow placeholder:text-muted-foreground focus:ring-1"
        />
        {hasValue && (
          <button
            type="button"
            aria-label="Clear search"
            onClick={clear}
            className="absolute right-2 top-1/2 flex h-4 w-4 -translate-y-1/2 items-center justify-center rounded-sm text-muted-foreground transition-colors hover:bg-accent hover:text-foreground"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        )}
      </div>
      {isSearching && (
        <span className="shrink-0 text-xs tabular-nums text-muted-foreground">
          {resultCount} {resultCount === 1 ? "result" : "results"}
        </span>
      )}
    </div>
  );
}