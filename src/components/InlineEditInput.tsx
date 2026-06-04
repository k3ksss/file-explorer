// InlineEditInput — inline text field used for creating and renaming nodes,
// with live validation and Enter/Escape commit/cancel handling.
import { useEffect, useRef, useState } from "react";
import { toast } from "sonner";

import { cn } from "@/lib/utils";

const MONO = "'DM Mono', ui-monospace, monospace";

type InlineEditInputProps = {
  initialValue: string;
  /** Returns an error string when invalid, or null when valid. */
  validate: (name: string) => string | null;
  onSubmit: (name: string) => void;
  onCancel: () => void;
  className?: string;
};

/**
 * A tiny auto-focused text input used for inline rename. Enter confirms,
 * Escape (or blur) cancels. Invalid names surface a toast and keep editing.
 */
export function InlineEditInput({
  initialValue,
  validate,
  onSubmit,
  onCancel,
  className,
}: InlineEditInputProps) {
  const [value, setValue] = useState(initialValue);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    const input = inputRef.current;
    if (!input) return;
    input.focus();
    // Select the base name (before the extension) for quick editing.
    const dot = initialValue.lastIndexOf(".");
    if (dot > 0) input.setSelectionRange(0, dot);
    else input.select();
  }, [initialValue]);

  const commit = () => {
    const trimmed = value.trim();
    if (trimmed === initialValue) {
      onCancel();
      return;
    }
    const error = validate(trimmed);
    if (error) {
      toast.error(error);
      return;
    }
    onSubmit(trimmed);
  };

  return (
    <input
      ref={inputRef}
      type="text"
      value={value}
      maxLength={255}
      onClick={(e) => e.stopPropagation()}
      onDoubleClick={(e) => e.stopPropagation()}
      onChange={(e) => setValue(e.target.value)}
      onKeyDown={(e) => {
        e.stopPropagation();
        if (e.key === "Enter") {
          e.preventDefault();
          commit();
        } else if (e.key === "Escape") {
          e.preventDefault();
          onCancel();
        }
      }}
      onBlur={onCancel}
      className={cn(
        "min-w-0 flex-1 rounded-[3px] border border-accent-blue bg-background px-1 text-[12px] text-foreground outline-none",
        className,
      )}
      style={{ fontFamily: MONO }}
    />
  );
}