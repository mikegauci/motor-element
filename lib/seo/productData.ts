import { siteUrl } from "@/lib/email/layout";
import { examples } from "@/lib/shop/catalogExamples";
import { VARIANT_COLOR_PARAM, VARIANT_SIZE_PARAM } from "@/lib/shop/variantParams";
import type { Product, ProductImage, ProductType } from "@/types/product";
import type { ProductOptions } from "@/types/productOptions";

export const GOOGLE_PRODUCT_CATEGORY: Record<ProductType, { id: number; path: string }> = {
  "t-shirt": { id: 212, path: "Apparel & Accessories > Clothing > Shirts & Tops" },
  hoodie: { id: 212, path: "Apparel & Accessories > Clothing > Shirts & Tops" },
  mug: { id: 2169, path: "Home & Garden > Kitchen & Dining > Tableware > Drinkware > Mugs" },
  poster: { id: 500044, path: "Home & Garden > Decor > Artwork > Posters, Prints, & Visual Artwork" },
  canvas: { id: 500044, path: "Home & Garden > Decor > Artwork > Posters, Prints, & Visual Artwork" },
};

export const PRODUCT_TYPE_LABEL: Record<ProductType, string> = {
  "t-shirt": "T-shirts",
  hoodie: "Hoodies",
  mug: "Mugs",
  poster: "Posters",
  canvas: "Canvas prints",
};

interface SeoVariant {
  sku: string;
  title: string;
  color: string | null;
  size: string | null;
  price: number;
  url: string;
  image: string | null;
}

function absolute(url: string) {
  return url.startsWith("http") ? url : `${siteUrl()}${url}`;
}

export function productPageUrl(product: Pick<Product, "slug">) {
  return `${siteUrl()}/product/${product.slug}`;
}

export function productImageUrls(product: Product, images: ProductImage[], color?: string | null): string[] {
  const matching = color
    ? images.filter((image) => image.color?.toLowerCase() === color.toLowerCase())
    : [];
  const ordered = [...matching, ...images.filter((image) => !matching.includes(image))].map((image) => image.url);
  const example = Object.hasOwn(examples, product.slug) ? `/images/catalog/${examples[product.slug].image}.webp` : null;
  const urls = [...ordered, product.thumbnailUrl, example].filter((url): url is string => !!url);
  return Array.from(new Set(urls.map(absolute)));
}

function variantUrl(product: Pick<Product, "slug">, color: string | null, size: string | null) {
  const params = new URLSearchParams();
  if (color) params.set(VARIANT_COLOR_PARAM, color);
  if (size) params.set(VARIANT_SIZE_PARAM, size);
  const query = params.toString();
  return query ? `${productPageUrl(product)}?${query}` : productPageUrl(product);
}

export function productVariants(product: Product, options: ProductOptions | null, images: ProductImage[]): SeoVariant[] {
  if (!options) return [];
  const colors = new Map(options.colors.map((color) => [color.id, color.title]));
  const sizes = new Map(options.sizes.map((size) => [size.id, size.title]));
  return options.variants.map((variant) => {
    const color = colors.get(variant.colorId) ?? null;
    const size = sizes.get(variant.sizeId) ?? null;
    return {
      sku: `${product.slug}-${variant.id}`,
      title: [color, size].filter(Boolean).join(" / "),
      color,
      size,
      price: variant.price,
      url: variantUrl(product, color, size),
      image: productImageUrls(product, images, color)[0] ?? null,
    };
  });
}

export function priceRange(product: Product, options: ProductOptions | null) {
  const prices = options?.variants.map((variant) => variant.price) ?? [];
  return {
    low: prices.length ? Math.min(...prices) : product.basePrice,
    high: prices.length ? Math.max(...prices) : product.basePrice,
  };
}

export function dollars(cents: number) {
  return (cents / 100).toFixed(2);
}
