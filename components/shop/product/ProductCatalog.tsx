"use client";

import Image from "next/image";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import {
  SHOP_ALL_HREF,
  SHOP_CATEGORIES,
  TYPE_LABELS,
  categoryHref,
  findCategory,
} from "@/lib/shop/productCategories";
import type { Product } from "@/types/product";

function formatPrice(cents: number) {
  return `$${(cents / 100).toFixed(2)}`;
}

const filterBase =
  "inline-flex min-h-[40px] items-center border px-4 font-sub text-xs font-bold uppercase tracking-widest transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white";
const filterActive = `${filterBase} border-ignition bg-ignition text-white`;
const filterIdle = `${filterBase} border-white/15 text-muted hover:border-white/40 hover:text-white`;

export function ProductCatalogWithParams({ products }: { products: Product[] }) {
  const searchParams = useSearchParams();
  return <ProductCatalog products={products} typeParam={searchParams.get("type")} />;
}

export function ProductCatalog({
  products,
  typeParam,
}: {
  products: Product[];
  typeParam: string | null;
}) {
  const active = findCategory(typeParam);
  const visible = active
    ? products.filter((product) => product.type === active.type)
    : products;
  const availableTypes = new Set(products.map((product) => product.type));
  const categories = SHOP_CATEGORIES.filter((category) =>
    availableTypes.has(category.type)
  );

  return (
    <>
      {categories.length > 1 && (
        <nav aria-label="Filter by product type" className="mt-12">
          <ul className="flex flex-wrap gap-2">
            <li>
              <Link
                href={SHOP_ALL_HREF}
                scroll={false}
                aria-current={active ? undefined : "page"}
                className={active ? filterIdle : filterActive}
              >
                All
              </Link>
            </li>
            {categories.map((category) => {
              const isActive = active?.slug === category.slug;
              return (
                <li key={category.slug}>
                  <Link
                    href={categoryHref(category)}
                    scroll={false}
                    aria-current={isActive ? "page" : undefined}
                    className={isActive ? filterActive : filterIdle}
                  >
                    {category.label}
                  </Link>
                </li>
              );
            })}
          </ul>
        </nav>
      )}

      <div className="mt-8 grid grid-cols-1 gap-8 sm:grid-cols-2 lg:grid-cols-3">
        {visible.map((product) => (
          <Link
            key={product.id}
            href={`/product/${product.slug}`}
            className="group relative flex flex-col items-center border border-white/10 bg-white/5 p-8 transition hover:border-white/25 hover:bg-white/10"
          >
            {product.thumbnailUrl ? (
              <div className="relative mb-4 h-48 w-48 overflow-hidden">
                <Image
                  src={product.thumbnailUrl}
                  alt={product.name}
                  fill
                  className="object-contain transition group-hover:scale-105"
                  sizes="192px"
                />
              </div>
            ) : (
              <div className="mb-4 flex h-48 w-48 items-center justify-center bg-white/5">
                <span className="font-sub text-xs font-bold uppercase tracking-widest text-muted">
                  {TYPE_LABELS[product.type] ?? product.type}
                </span>
              </div>
            )}
            <h2 className="font-heading text-2xl text-white">
              {product.name}
            </h2>
            <p className="mt-2 text-center text-sm text-white/60">
              {TYPE_LABELS[product.type] ?? product.type} &middot;{" "}
              {formatPrice(product.basePrice)}
            </p>
          </Link>
        ))}
      </div>

      {products.length > 0 && visible.length === 0 && (
        <p className="mt-8 text-center text-sm text-muted">
          Nothing in {active?.label} right now.{" "}
          <Link href={SHOP_ALL_HREF} scroll={false} className="text-white underline">
            See all products
          </Link>
        </p>
      )}
    </>
  );
}
