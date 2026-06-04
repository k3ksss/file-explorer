// API layer — fetches the project from the remote API and parses flat
// filepath strings into a navigable list of node objects.
import type { FileNode } from "@/types";

const API_URL = "https://ab-file-explorer.athleticnext.workers.dev/?file=regular";

export type ProjectResponse = {
  name: string;
  filepaths: string[];
};

/**
 * Fetches the project file listing from the remote API.
 * Throws a descriptive error if the request fails.
 */
export async function fetchProject(): Promise<ProjectResponse> {
  let response: Response;
  try {
    response = await fetch(API_URL);
  } catch (error) {
    throw new Error(
      `Failed to reach the file explorer API: ${
        error instanceof Error ? error.message : String(error)
      }`,
    );
  }

  if (!response.ok) {
    throw new Error(
      `File explorer API returned ${response.status} ${response.statusText}`,
    );
  }

  try {
    return (await response.json()) as ProjectResponse;
  } catch (error) {
    throw new Error(
      `Failed to parse file explorer API response: ${
        error instanceof Error ? error.message : String(error)
      }`,
    );
  }
}

/**
 * Converts a flat array of filepaths into a flat list of FileNode objects.
 *
 * Deduplication: a folder such as `src` appears in the prefix of many paths
 * (`src/a.ts`, `src/b.ts`, ...). We walk each path segment-by-segment and use a
 * `seenFolders` set keyed by folder id so every folder is emitted exactly once,
 * no matter how many files live under it.
 *
 * Id prefixes: folders use `f:` and files use `fi:`. The prefix guarantees a
 * file and a folder that share the same path string can never collide on id,
 * and it lets the rest of the app tell a node's kind straight from its id.
 *
 * Example:
 *   input:  ["src/index.ts", "src/lib/util.ts", "README.md"]
 *   output: [
 *     { id: "f:src",            name: "src",      type: "folder", parentId: null    },
 *     { id: "fi:src/index.ts",  name: "index.ts", type: "file",   parentId: "f:src" },
 *     { id: "f:src/lib",        name: "lib",      type: "folder", parentId: "f:src" },
 *     { id: "fi:src/lib/util.ts", name: "util.ts", type: "file",  parentId: "f:src/lib" },
 *     { id: "fi:README.md",     name: "README.md", type: "file",  parentId: null    },
 *   ]
 */
export function parsePathsToNodes(
  _name: string,
  filepaths: string[],
): FileNode[] {
  const nodes: FileNode[] = [];
  const seenFolders = new Set<string>();

  for (const path of filepaths) {
    const segments = path.split("/").filter(Boolean);
    if (segments.length === 0) continue;

    const folderSegments = segments.slice(0, -1);
    const fileName = segments[segments.length - 1];

    let parentFolderPath = "";

    for (let i = 0; i < folderSegments.length; i++) {
      const segment = folderSegments[i];
      const folderPath = parentFolderPath
        ? `${parentFolderPath}/${segment}`
        : segment;
      const folderId = `f:${folderPath}`;

      if (!seenFolders.has(folderId)) {
        seenFolders.add(folderId);
        nodes.push({
          id: folderId,
          name: segment,
          type: "folder",
          parentId: parentFolderPath ? `f:${parentFolderPath}` : null,
        });
      }

      parentFolderPath = folderPath;
    }

    nodes.push({
      id: `fi:${path}`,
      name: fileName,
      type: "file",
      parentId: parentFolderPath ? `f:${parentFolderPath}` : null,
    });
  }

  return nodes;
}