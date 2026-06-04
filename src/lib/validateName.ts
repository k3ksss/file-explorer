/**
 * Shared file/folder name validation used by both the "+new" modal and the
 * inline rename flow. Returns a single error string (priority order) or null
 * when the name is valid. The name is expected to already be trimmed.
 */

const FORBIDDEN_CHARS = /[<>:"/\\|?*]/;

const RESERVED_NAMES = new Set<string>([
  "CON",
  "PRN",
  "AUX",
  "NUL",
  ...Array.from({ length: 9 }, (_, i) => `COM${i + 1}`),
  ...Array.from({ length: 9 }, (_, i) => `LPT${i + 1}`),
]);

export function validateNodeName(
  trimmed: string,
  siblingNames: string[],
): string | null {
  // 1. Empty check
  if (!trimmed) {
    return "name cannot be empty";
  }

  // 2. Forbidden characters
  if (FORBIDDEN_CHARS.test(trimmed)) {
    return 'name cannot contain < > : " / \\ | ? *';
  }

  // 3. Reserved Windows names (with or without extension)
  const baseName = trimmed.split(".")[0].toUpperCase();
  if (RESERVED_NAMES.has(baseName)) {
    return "this name is reserved by the operating system";
  }

  // 4. Relative path traversal
  if (trimmed === "." || trimmed === "..") {
    return "name cannot be a relative path indicator";
  }

  // 5. Trailing period (whitespace already trimmed by caller)
  if (trimmed.endsWith(".")) {
    return "name cannot end with a period";
  }

  // 6. Length limit
  if (trimmed.length > 255) {
    return "name must be 255 characters or fewer";
  }

  // 7. Duplicate name check (case insensitive, same parent)
  const lower = trimmed.toLowerCase();
  if (siblingNames.some((n) => n.toLowerCase() === lower)) {
    return "a file or folder with this name already exists here";
  }

  return null;
}