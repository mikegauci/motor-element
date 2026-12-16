import type { ProductType } from "@/types/product";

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
  return `${SHOP_ALL_HREF}#${category.slug}`;
}
