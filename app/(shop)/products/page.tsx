import { Suspense } from "react";
import { getActiveProducts } from "@/lib/supabase/queries/products";
import { getDropProductIds, getStorefrontDrops } from "@/lib/supabase/queries/drops";
import LimitedDropsGrid from "@/components/shop/drops/LimitedDropsGrid";
import {
  ProductCatalog,
  ProductCatalogWithParams,
} from "@/components/shop/product/ProductCatalog";

export default async function ProductsPage() {
  const [{ data: allProducts }, { data: drops }, { data: dropIds }] = await Promise.all([
    getActiveProducts(),
    getStorefrontDrops(),
    getDropProductIds(),
  ]);
  const products = allProducts?.filter((product) => !dropIds?.has(product.id)) ?? [];

  return (
    <div className="mx-auto max-w-7xl px-6 py-24">
      <h1 className="font-heading text-display text-white">SHOP ALL</h1>

      <LimitedDropsGrid drops={drops ?? []} />

      <Suspense fallback={<ProductCatalog products={products} typeParam={null} />}>
        <ProductCatalogWithParams products={products} />
      </Suspense>

      {!products.length && (
        <p className="mt-8 text-center text-sm text-muted">
          No products available yet. Check back soon.
        </p>
      )}
    </div>
  );
}
