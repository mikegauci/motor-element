import { createClient } from "@/lib/supabase/server";
import { buildPublicUrl, requireServiceClient } from "@/lib/supabase/storage";
import type { ListParams, ListResult } from "@/lib/admin/list";
import { ORIGINAL_PHOTO_BUCKET } from "@/lib/customizer/originalPhoto";
import { parseCarTags, type CarTags } from "@/lib/shop/recommendations";

export type GenerationKind = "car" | "background";

export const GENERATION_KINDS: GenerationKind[] = ["car", "background"];

export const GENERATION_SORTABLE = ["created_at"] as const;

const ORIGINAL_URL_SECONDS = 60 * 60;

export const GENERATION_BUCKETS = {
  car: { bucket: "car-images" },
  background: { bucket: "backgrounds" },
} as const;

export interface GenerationOrderLink {
  itemId: string;
  orderId: string;
  status: string;
}

export interface Generation {
  id: string;
  kind: GenerationKind;
  imageUrl: string;
  cutoutUrl: string | null;
  originalUrl: string | null;
  costUsd: number | null;
  bytes: number;
  model: string | null;
  tags: CarTags | null;
  createdAt: string;
  orders: GenerationOrderLink[];
}

type QueryResult<T> = { data: T; error: null } | { data: null; error: string };

type GenerationRow = {
  id: string;
  storage_path: string;
  bytes: number;
  metadata: unknown;
  tags?: unknown;
  original_storage_path?: string | null;
  cutout_storage_path?: string | null;
  created_at: string;
  order_items?: { id: string; order_id: string; orders: { status: string } | null }[];
};

function modelFrom(metadata: unknown): string | null {
  if (!metadata || typeof metadata !== "object") return null;
  const endpoint = (metadata as Record<string, unknown>).fal_endpoint_id;
  return typeof endpoint === "string" ? endpoint : null;
}

function cutoutPath(row: GenerationRow): string | null {
  if (row.cutout_storage_path) return row.cutout_storage_path;
  const fromMetadata = (row.metadata as { cutout_storage_path?: unknown } | null)?.cutout_storage_path;
  return typeof fromMetadata === "string" ? fromMetadata : null;
}

function toGeneration(kind: GenerationKind, row: GenerationRow): Generation {
  return {
    id: row.id,
    kind,
    imageUrl: buildPublicUrl(GENERATION_BUCKETS[kind].bucket, row.storage_path),
    cutoutUrl: cutoutPath(row)
      ? buildPublicUrl(GENERATION_BUCKETS[kind].bucket, cutoutPath(row)!)
      : null,
    originalUrl: null,
    costUsd: null,
    bytes: row.bytes,
    model: modelFrom(row.metadata),
    tags: parseCarTags(row.tags),
    createdAt: row.created_at,
    orders: (row.order_items ?? []).map((item) => ({
      itemId: item.id,
      orderId: item.order_id,
      status: item.orders?.status ?? "unknown",
    })),
  };
}

async function attachOriginalUrls(rows: GenerationRow[], generations: Generation[]) {
  const paths = Array.from(
    new Set(rows.map((row) => row.original_storage_path).filter((p): p is string => !!p)),
  );
  if (paths.length === 0) return;
  const { data } = await requireServiceClient()
    .storage.from(ORIGINAL_PHOTO_BUCKET)
    .createSignedUrls(paths, ORIGINAL_URL_SECONDS);
  const byPath = new Map((data ?? []).map((entry) => [entry.path, entry.signedUrl]));
  rows.forEach((row, index) => {
    if (row.original_storage_path) {
      generations[index].originalUrl = byPath.get(row.original_storage_path) ?? null;
    }
  });
}

function requestIdFrom(metadata: unknown): string | null {
  if (!metadata || typeof metadata !== "object") return null;
  const id = (metadata as Record<string, unknown>).fal_request_id;
  return typeof id === "string" ? id : null;
}

async function attachCosts(rows: GenerationRow[], generations: Generation[]) {
  const ids = rows.map((row) => requestIdFrom(row.metadata)).filter((id): id is string => !!id);
  if (ids.length === 0) return;
  const { data } = await requireServiceClient()
    .from("generation_jobs")
    .select("fal_request_id, est_cost_usd")
    .in("fal_request_id", ids);
  const byRequest = new Map((data ?? []).map((job) => [job.fal_request_id, Number(job.est_cost_usd)]));
  rows.forEach((row, index) => {
    const id = requestIdFrom(row.metadata);
    generations[index].costUsd = id ? (byRequest.get(id) ?? null) : null;
  });
}

export async function listGenerations(
  kind: GenerationKind,
  params: ListParams<"ordered">
): Promise<QueryResult<ListResult<Generation>>> {
  const supabase = await createClient();
  const ordered = params.filters.ordered;

  if (kind === "background") {
    if (ordered === "yes") return { data: { rows: [], total: 0 }, error: null };
    const { data, error, count } = await supabase
      .from("generated_backgrounds")
      .select("id, storage_path, bytes, metadata, created_at", { count: "exact" })
      .order(params.sort.column, { ascending: params.sort.ascending })
      .order("id")
      .range(params.from, params.to);
    if (error) return { data: null, error: error.message };
    const generations = data.map((row) => toGeneration(kind, row));
    await attachCosts(data, generations);
    return { data: { rows: generations, total: count ?? 0 }, error: null };
  }

  const embed =
    ordered === "yes"
      ? "order_items!inner(id, order_id, orders(status))"
      : "order_items(id, order_id, orders(status))";
  let query = supabase
    .from("generated_car_images")
    .select(`id, storage_path, bytes, metadata, tags, original_storage_path, cutout_storage_path, created_at, ${embed}`, { count: "exact" });
  if (ordered === "no") query = query.is("order_items", null);

  const { data, error, count } = await query
    .order(params.sort.column, { ascending: params.sort.ascending })
    .order("id")
    .range(params.from, params.to);
  if (error) return { data: null, error: error.message };
  const rows = data as unknown as GenerationRow[];
  const generations = rows.map((row) => toGeneration(kind, row));
  await attachOriginalUrls(rows, generations);
  await attachCosts(rows, generations);
  return { data: { rows: generations, total: count ?? 0 }, error: null };
}

export async function carImageExists(id: string): Promise<boolean> {
  const { data } = await requireServiceClient()
    .from("generated_car_images")
    .select("id")
    .eq("id", id)
    .maybeSingle();
  return !!data;
}
