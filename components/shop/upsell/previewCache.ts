import { resolveDesignerPlaceholderUrl } from "@/components/shop/customizer/constants";
import { brandTeePrintPath, UPSELL_DISMISS_KEY } from "@/lib/shop/upsells";
import type { UpsellCatalog } from "@/types/upsell";
import { artworkPlacement, prepareArtwork, renderMockup, trimmedArtwork } from "./upsellArtwork";

let expires = 0;
let catalogRequest: Promise<UpsellCatalog> | null = null;

export function loadCatalog() {
  if (!catalogRequest || Date.now() >= expires) {
    expires = Date.now() + 300_000;
    catalogRequest = fetch("/api/upsells")
      .then((res) => (res.ok ? res.json() : Promise.reject(new Error("Catalog unavailable"))))
      .catch(() => {
        catalogRequest = null;
        return { products: [], brandTee: null };
      });
  }
  return catalogRequest;
}

function normalize(value: string | null | undefined) {
  return (value ?? "").toLowerCase().replace(/[\s_-]+/g, " ").trim();
}

const COLOR_FAMILIES = [
  ["black"],
  ["white"],
  ["navy"],
  ["grey", "gray", "heather", "ash", "charcoal"],
];

export function closestColor(colors: string[], wanted: string | undefined) {
  const target = normalize(wanted);
  const exact = colors.find((color) => normalize(color) === target);
  if (exact) return exact;
  const family = COLOR_FAMILIES.find((words) => words.some((word) => target.includes(word)));
  const related = family
    ? colors.find((color) => family.some((word) => normalize(color).includes(word)))
    : undefined;
  return related ?? colors.find((color) => normalize(color) === "white") ?? colors[0] ?? "";
}

export function unique(values: string[]) {
  return Array.from(new Set(values));
}

const previews = new Map<string, Promise<Blob>>();

export function cachedPreview(key: string, render: () => Promise<Blob>) {
  const cached = previews.get(key);
  if (cached) return cached;
  const pending = render();
  if (previews.size >= 24) previews.delete(previews.keys().next().value!);
  previews.set(key, pending);
  pending.catch(() => previews.delete(key));
  return pending;
}

const bundleDefaults: Record<string, string> = { hoodie: "Dark Heather", mug: "White", poster: "Black" };

export function bundleColor(type: string, colors: string[], color: string) {
  return closestColor(colors, bundleDefaults[type] ?? color);
}

export async function bundlePreview(type: string, color: string, size: string, source: string | Promise<string> | null) {
  const art = typeof source === "string" ? await trimmedArtwork(source) : await source ?? resolveDesignerPlaceholderUrl(color);
  const placement = await artworkPlacement(type, color, size, art);
  return renderMockup(type, color, size, art, placement);
}

export async function warmOffers(
  type: string, color: string, size: string, blob: Blob, upload: Promise<string | undefined>
) {
  if (sessionStorage.getItem(UPSELL_DISMISS_KEY) === "1") return;
  const artwork = prepareArtwork(blob, upload);
  const { products, brandTee } = await loadCatalog();
  for (const product of products) {
    if (product.type === type) continue;
    const selected = bundleColor(product.type, product.variants.map((v) => v.color), color);
    const sizes = product.variants.filter((v) => v.color === selected).map((v) => v.size);
    const active = sizes.includes(size) ? size : sizes[0];
    const pending = bundlePreview(product.type, selected, active, artwork);
    pending.catch(() => {}); // Failed speculative renders can retry on mount.
    void upload.then((source) => {
      if (source) cachedPreview([product.type, selected, active, source].join("|"), () => pending);
    }).catch(() => {});
  }
  if (brandTee) {
    const selected = closestColor(Object.keys(brandTee.sizesByColor), color);
    const path = brandTeePrintPath(selected, {});
    if (path) void cachedPreview([selected, path].join("|"), () => renderMockup("t-shirt", selected, size, path));
  }
}
