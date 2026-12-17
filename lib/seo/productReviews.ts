import { unstable_cache } from "next/cache";
import { requireServiceClient } from "@/lib/supabase/storage";
import { REVIEWS_TAG } from "@/lib/content/tags";

export interface ProductReviewSnippet {
  authorName: string;
  rating: number;
  body: string;
  publishedAt: string;
}

export interface ProductReviewSummary {
  ratingValue: number;
  reviewCount: number;
  reviews: ProductReviewSnippet[];
}

const SNIPPET_LIMIT = 5;
const CACHE_SECONDS = 3600;

interface ReviewRow {
  author_name: string;
  rating: number;
  body: string;
  reviewed_at: string | null;
  created_at: string;
}

async function orderIdsContaining(productId: string): Promise<string[]> {
  const { data, error } = await requireServiceClient()
    .from("order_items")
    .select("order_id")
    .eq("product_id", productId);
  if (error) throw new Error(`order items lookup: ${error.message}`);
  return Array.from(new Set((data ?? []).map((row: { order_id: string }) => row.order_id)));
}

async function linkedReviews(productId: string, etsyListingIds: string[]): Promise<ReviewRow[]> {
  const orderIds = await orderIdsContaining(productId);
  const filters = [
    etsyListingIds.length ? `etsy_listing_id.in.(${etsyListingIds.join(",")})` : null,
    orderIds.length ? `order_id.in.(${orderIds.join(",")})` : null,
  ].filter(Boolean);
  if (filters.length === 0) return [];
  const { data, error } = await requireServiceClient()
    .from("reviews")
    .select("author_name, rating, body, reviewed_at, created_at")
    .eq("published", true)
    .or(filters.join(","))
    .order("reviewed_at", { ascending: false, nullsFirst: false })
    .order("created_at", { ascending: false });
  if (error) throw new Error(`product reviews lookup: ${error.message}`);
  return (data ?? []) as ReviewRow[];
}

async function summarize(productId: string, etsyListingIds: string[]): Promise<ProductReviewSummary | null> {
  const rows = (await linkedReviews(productId, etsyListingIds)).filter(
    (row) => row.rating >= 1 && row.rating <= 5 && row.body.trim()
  );
  if (rows.length === 0) return null;
  const total = rows.reduce((sum, row) => sum + row.rating, 0);
  return {
    ratingValue: Math.round((total / rows.length) * 10) / 10,
    reviewCount: rows.length,
    reviews: rows.slice(0, SNIPPET_LIMIT).map((row) => ({
      authorName: row.author_name,
      rating: row.rating,
      body: row.body,
      publishedAt: (row.reviewed_at ?? row.created_at).slice(0, 10),
    })),
  };
}

export async function getProductReviewSummary(
  productId: string,
  etsyListingIds: string[]
): Promise<ProductReviewSummary | null> {
  const ids = Array.from(new Set(etsyListingIds.filter((id) => /^\d+$/.test(id)))).sort();
  try {
    return await unstable_cache(summarize, ["product-review-summary", productId, ids.join(",")], {
      tags: [REVIEWS_TAG],
      revalidate: CACHE_SECONDS,
    })(productId, ids);
  } catch (error) {
    console.error("[seo] product review summary failed", error);
    return null;
  }
}
