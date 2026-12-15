import type { ProductType } from "@/types/product";

export const TYPE_LABELS: Record<ProductType, string> = {
  "t-shirt": "T-Shirt",
  hoodie: "Hoodie",
  poster: "Poster",
  canvas: "Canvas",
  mug: "Mug",
};

interface ShopCategory {
  slug: string;
  type: ProductType;
  label: string;
}

export const SHOP_CATEGORIES: ShopCategory[] = [
  { slug: "tees", type: "t-shirt", label: "Tees" },
  { slug: "hoodies", type: "hoodie", label: "Hoodies" },
  { slug: "mugs", type: "mug", label: "Mugs" },
  { slug: "posters", type: "poster", label: "Posters" },
  { slug: "canvas", type: "canvas", label: "Canvas" },
];

export const SHOP_ALL_HREF = "/products";

export function categoryHref(category: ShopCategory) {
  return `${SHOP_ALL_HREF}?type=${category.slug}`;
}

export function findCategory(value: string | null | undefined) {
  if (!value) return null;
  const key = value.toLowerCase();
  return (
    SHOP_CATEGORIES.find(
      (category) => category.slug === key || category.type === key
    ) ?? null
  );
}
