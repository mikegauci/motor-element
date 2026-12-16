import redirects from "./productSlugs.json";

const canonical = new Map(Object.entries(redirects));
const original = new Map(Array.from(canonical, ([from, to]) => [to, from]));

export function storefrontSlug(slug: string): string {
  return canonical.get(slug) ?? slug;
}

// The public URL and persisted catalogue key can differ for renamed products.
export function catalogSlug(slug: string): string {
  return original.get(slug) ?? slug;
}
