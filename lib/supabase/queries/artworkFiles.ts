import { buildPublicUrl, requireServiceClient } from "@/lib/supabase/storage";
import type { ListParams, ListResult } from "@/lib/admin/list";

export const ARTWORK_BUCKET = "artwork";

const MAX_DEPTH = 3;

export interface ArtworkFile {
  path: string;
  folder: string;
  kind: string | null;
  url: string;
  bytes: number;
  createdAt: string;
}

type QueryResult<T> = { data: T; error: null } | { data: null; error: string };

type StorageEntry = {
  name: string;
  id: string | null;
  created_at?: string | null;
  metadata?: { size?: number } | null;
};

type ListedFile = StorageEntry & { path: string };

async function collectFiles(prefix: string, depth: number): Promise<ListedFile[]> {
  const storage = requireServiceClient().storage.from(ARTWORK_BUCKET);
  const { data, error } = await storage.list(prefix, { limit: 1000, sortBy: { column: "name", order: "asc" } });
  if (error) throw new Error(error.message);
  const files: ListedFile[] = [];
  const nested: Promise<ListedFile[]>[] = [];
  for (const entry of data ?? []) {
    const path = prefix ? `${prefix}/${entry.name}` : entry.name;
    if (entry.id) {
      if (entry.name !== ".emptyFolderPlaceholder") files.push({ ...entry, path });
    } else if (depth < MAX_DEPTH) {
      nested.push(collectFiles(path, depth + 1));
    }
  }
  const children = await Promise.all(nested);
  return files.concat(...children);
}

export async function listArtworkFiles(
  params: ListParams
): Promise<QueryResult<ListResult<ArtworkFile>>> {
  try {
    const entries = await collectFiles("", 0);
    const { data: rows } = await requireServiceClient()
      .from("artwork")
      .select("storage_path, metadata");
    const kinds = new Map<string, string>();
    for (const row of rows ?? []) {
      const kind = (row.metadata as { kind?: unknown } | null)?.kind;
      if (typeof kind === "string") kinds.set(row.storage_path, kind);
    }
    const files: ArtworkFile[] = entries
      .map((entry) => ({
        path: entry.path,
        folder: entry.path.split("/")[0],
        kind: kinds.get(entry.path) ?? null,
        url: buildPublicUrl(ARTWORK_BUCKET, entry.path),
        bytes: entry.metadata?.size ?? 0,
        createdAt: entry.created_at ?? "",
      }))
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt) || a.path.localeCompare(b.path));
    return {
      data: { rows: files.slice(params.from, params.to + 1), total: files.length },
      error: null,
    };
  } catch (error) {
    return { data: null, error: error instanceof Error ? error.message : "Failed to list artwork" };
  }
}
