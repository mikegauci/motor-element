import { getActiveProducts } from "@/lib/supabase/queries/products";
import { getDropProductIds } from "@/lib/supabase/queries/drops";
import { getStorefrontImages, getStorefrontVariants } from "@/lib/supabase/queries/catalog";
import { buildProductOptions } from "@/lib/products/options";
import type { Product, ProductImage } from "@/types/product";
import type { ProductOptions } from "@/types/productOptions";

export interface CatalogEntry {
  product: Product;
  options: ProductOptions | null;
  images: ProductImage[];
}

export async function getSeoCatalog(): Promise<CatalogEntry[]> {
  const [{ data: products, error }, { data: dropIds }] = await Promise.all([
    getActiveProducts(),
    getDropProductIds(),
  ]);
  if (error || !products) throw new Error(`catalog lookup: ${error ?? "no products"}`);
  const regular = products.filter((product) => !dropIds?.has(product.id));
  return Promise.all(
    regular.map(async (product) => {
      const [{ data: variants }, { data: images }] = await Promise.all([
        getStorefrontVariants(product.id),
        getStorefrontImages(product.id),
      ]);
      return {
        product,
        options: buildProductOptions(product, variants ?? []),
        images: images ?? [],
      };
    })
  );
}
