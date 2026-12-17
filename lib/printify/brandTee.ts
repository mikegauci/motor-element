import { printifyFetch, shopPath } from "./client";
import { BRAND_TEE_SIZES } from "@/lib/shop/upsells";

// Branded tees use blueprint orders with their own artwork. Dark Heather is
// available from the provider but isn't published as a custom shirt option.
export async function darkHeatherVariants(productId: string) {
  const product = await printifyFetch<{
    variants: { id: number; title: string; is_available: boolean }[];
  }>(shopPath(`/products/${encodeURIComponent(productId)}.json`), {
    next: { revalidate: 300 },
    signal: AbortSignal.timeout(4000),
  });
  const result = new Map<string, number>();
  for (const size of BRAND_TEE_SIZES) {
    const variant = product.variants.find((v) => v.title === `Dark Heather / ${size}`);
    if (variant?.is_available) result.set(size, variant.id);
  }
  return result;
}
