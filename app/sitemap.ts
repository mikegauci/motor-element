import type { MetadataRoute } from "next";
import { siteUrl } from "@/lib/email/layout";
import { getActiveProducts } from "@/lib/supabase/queries/products";

export const revalidate = 3600;

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const { data, error } = await getActiveProducts();
  if (error) throw new Error("Could not load products for the sitemap");
  const paths = ["/", "/products", "/about", "/faq", "/contact", "/shipping", "/returns"];
  const productPaths = (data ?? []).map(({ slug }) => `/product/${slug}`);
  return [...paths, ...productPaths].map((path) => ({ url: `${siteUrl()}${path}` }));
}
