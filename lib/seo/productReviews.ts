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
  ratingCount: number;
  reviews: ProductReviewSnippet[];
  reviewIds: string[];
}

export interface RatingTotal {
  ratingValue: number;
  ratingCount: number;
}

const SNIPPET_LIMIT = 5;
const CACHE_SECONDS = 3600;

interface ReviewRow {
  id: string;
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

interface LinkedReviewRow extends ReviewRow {
  published: boolean;
  etsy_review_id: string | null;
}

async function linkedReviews(productId: string, etsyListingIds: string[]): Promise<LinkedReviewRow[]> {
  const orderIds = await orderIdsContaining(productId);
  const filters = [
    etsyListingIds.length ? `etsy_listing_id.in.(${etsyListingIds.join(",")})` : null,
    orderIds.length ? `order_id.in.(${orderIds.join(",")})` : null,
  ].filter(Boolean);
  if (filters.length === 0) return [];
  const { data, error } = await requireServiceClient()
    .from("reviews")
    .select("id, author_name, rating, body, reviewed_at, created_at, published, etsy_review_id")
    .or(filters.join(","))
    .order("reviewed_at", { ascending: false, nullsFirst: false })
    .order("created_at", { ascending: false });
  if (error) throw new Error(`product reviews lookup: ${error.message}`);
  return (data ?? []) as LinkedReviewRow[];
}

async function etsyTotals(etsyListingIds: string[] | "all") {
  if (etsyListingIds !== "all" && etsyListingIds.length === 0) return { count: 0, sum: 0 };
  const query = requireServiceClient().from("etsy_listing_ratings").select("rating_count, rating_sum");
  const { data, error } = await (etsyListingIds === "all" ? query : query.in("listing_id", etsyListingIds));
  if (error) throw new Error(`etsy ratings lookup: ${error.message}`);
  return (data ?? []).reduce(
    (total: { count: number; sum: number }, row: { rating_count: number; rating_sum: number }) => ({
      count: total.count + row.rating_count,
      sum: total.sum + row.rating_sum,
    }),
    { count: 0, sum: 0 }
  );
}

const validRating = (rating: number) => Number.isInteger(rating) && rating >= 1 && rating <= 5;

async function summarize(productId: string, etsyListingIds: string[]): Promise<ProductReviewSummary | null> {
  const [rows, etsy] = await Promise.all([linkedReviews(productId, etsyListingIds), etsyTotals(etsyListingIds)]);
  const onSite = rows.filter((row) => row.etsy_review_id === null && validRating(row.rating));
  const ratingCount = etsy.count + onSite.length;
  if (ratingCount === 0) return null;
  const ratingSum = etsy.sum + onSite.reduce((sum, row) => sum + row.rating, 0);
  const visible = rows.filter((row) => row.published && validRating(row.rating) && row.body.trim());
  return {
    ratingValue: roundRating(ratingSum / ratingCount),
    ratingCount,
    reviews: visible.slice(0, SNIPPET_LIMIT).map((row) => ({
      authorName: row.author_name,
      rating: row.rating,
      body: row.body,
      publishedAt: (row.reviewed_at ?? row.created_at).slice(0, 10),
    })),
    reviewIds: visible.map((row) => row.id),
  };
}

const roundRating = (value: number) => Math.round(value * 100) / 100;

async function storeTotal(): Promise<RatingTotal | null> {
  const [etsy, onSite] = await Promise.all([
    etsyTotals("all"),
    requireServiceClient()
      .from("reviews")
      .select("rating")
      .is("etsy_review_id", null)
      .not("order_id", "is", null),
  ]);
  if (onSite.error) throw new Error(`site ratings lookup: ${onSite.error.message}`);
  const ratings = (onSite.data ?? []).map((row: { rating: number }) => row.rating).filter(validRating);
  const ratingCount = etsy.count + ratings.length;
  if (ratingCount === 0) return null;
  const ratingSum = etsy.sum + ratings.reduce((sum, rating) => sum + rating, 0);
  return { ratingValue: roundRating(ratingSum / ratingCount), ratingCount };
}

export async function getStoreRatingTotal(): Promise<RatingTotal | null> {
  try {
    return await unstable_cache(storeTotal, ["store-rating-total"], {
      tags: [REVIEWS_TAG],
      revalidate: CACHE_SECONDS,
    })();
  } catch (error) {
    console.error("[seo] store rating total failed", error);
    return null;
  }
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
