import { darkHeatherVariants } from "@/lib/printify/brandTee";
import { NextResponse } from "next/server";
import { getActiveProducts } from "@/lib/supabase/queries/products";
import { getDropProductIds } from "@/lib/supabase/queries/drops";
import { getStorefrontVariants, isPurchasable } from "@/lib/supabase/queries/catalog";
import {
  BRAND_TEE_COLORS,
  BRAND_TEE_PRICE_CENTS,
  BRAND_TEE_PRODUCT_SLUG,
  BRAND_TEE_SIZES,
  UPSELL_PRODUCT_TYPES,
} from "@/lib/shop/upsells";
import type { UpsellCatalog, UpsellProduct } from "@/types/upsell";

export const revalidate = 300;

export async function GET() {
  const [{ data: products, error }, { data: dropIds }] = await Promise.all([
    getActiveProducts(),
    getDropProductIds(),
  ]);
  if (!products || !dropIds) {
    console.error("[upsells] Products unavailable:", error);
    return NextResponse.json({ products: [], brandTee: null } satisfies UpsellCatalog);
  }

  const candidates = products.filter(
    (product) =>
      !dropIds.has(product.id) &&
      (UPSELL_PRODUCT_TYPES as readonly string[]).includes(product.type)
  );

  let teeProviderId: string | undefined;
  const withVariants = await Promise.all(
    candidates.map(async (product): Promise<UpsellProduct | null> => {
      const { data: variants } = await getStorefrontVariants(product.id);
      const purchasable = (variants ?? []).filter(isPurchasable);
      if (product.slug === BRAND_TEE_PRODUCT_SLUG) {
        teeProviderId = purchasable.find((v) => v.color === "Black")?.printifyProductId;
      }
      if (purchasable.length === 0) return null;
      return {
        id: product.id,
        slug: product.slug,
        name: product.name,
        type: product.type,
        variants: purchasable.map((variant) => ({
          size: variant.size,
          color: variant.color ?? "",
          price: variant.price,
        })),
      };
    })
  );

  const upsellProducts = withVariants.filter(
    (product): product is UpsellProduct => product !== null
  );
  const tee = upsellProducts.find((product) => product.slug === BRAND_TEE_PRODUCT_SLUG);
  const sizesByColor: Record<string, string[]> = {};
  if (tee) {
    for (const color of BRAND_TEE_COLORS) {
      const sizes = BRAND_TEE_SIZES.filter((size) =>
        tee.variants.some((v) => v.size === size && v.color === color)
      );
      if (sizes.length) sizesByColor[color] = sizes;
    }
    if (teeProviderId && !sizesByColor["Dark Heather"]) {
      try {
        const available = await darkHeatherVariants(teeProviderId);
        const sizes = sizesByColor.Black?.filter((size) => available.has(size));
        if (sizes?.length) sizesByColor["Dark Heather"] = sizes;
      } catch {
        console.warn("[upsells] Could not check Dark Heather availability");
      }
    }
  }

  const catalog: UpsellCatalog = {
    products: upsellProducts,
    brandTee:
      tee && Object.keys(sizesByColor).length > 0
        ? {
            productId: tee.id,
            price: BRAND_TEE_PRICE_CENTS,
            sizesByColor,
          }
        : null,
  };

  return NextResponse.json(catalog, {
    headers: { "Cache-Control": "private, max-age=300" },
  });
}
