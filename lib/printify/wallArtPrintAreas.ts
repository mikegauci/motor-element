import { printifyFetch } from "./client";
import type { PrintAreas } from "./printAreas";
import { wallArtArtworkScale, wallArtFillUrl } from "@/lib/shop/wallArt";

type CatalogVariant = {
  id: number;
  placeholders: Array<{ position: string; width: number; height: number }>;
};

const placeholderCache = new Map<string, Promise<Map<number, { width: number; height: number }>>>();

function loadPlaceholders(blueprintId: number, printProviderId: number) {
  const key = `${blueprintId}:${printProviderId}`;
  let pending = placeholderCache.get(key);
  if (!pending) {
    pending = printifyFetch<{ variants: CatalogVariant[] }>(
      `/catalog/blueprints/${blueprintId}/print_providers/${printProviderId}/variants.json`
    ).then(
      ({ variants }) =>
        new Map(
          variants.flatMap((variant) => {
            const front = variant.placeholders.find((p) => p.position === "front");
            return front ? [[variant.id, { width: front.width, height: front.height }] as const] : [];
          })
        )
    );
    pending.catch(() => placeholderCache.delete(key));
    placeholderCache.set(key, pending);
  }
  return pending;
}

function round(value: number) {
  return Math.round(value * 1e6) / 1e6;
}

export async function buildWallArtPrintAreas({
  blueprintId,
  printProviderId,
  variantId,
  artworkUrl,
  color,
}: {
  blueprintId: number;
  printProviderId: number;
  variantId: number;
  artworkUrl: string;
  color: string | null;
}): Promise<PrintAreas> {
  const placeholders = await loadPlaceholders(blueprintId, printProviderId);
  const placeholder = placeholders.get(variantId);
  if (!placeholder) {
    throw new Error(`Printify variant ${variantId} has no front print area`);
  }
  const { width, height } = placeholder;
  const artworkScale = wallArtArtworkScale(variantId);
  if (artworkScale === null) {
    throw new Error(`Printify variant ${variantId} is not a known wall art size`);
  }
  const fillUrl = wallArtFillUrl(color);
  const artwork = {
    src: artworkUrl,
    x: 0.5,
    y: 0.5,
    scale: round(artworkScale),
    angle: 0,
  };
  return {
    front: fillUrl
      ? [
          { src: fillUrl, x: 0.5, y: 0.5, scale: round(Math.max(1, height / width)), angle: 0 },
          artwork,
        ]
      : [artwork],
  };
}
