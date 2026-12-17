import { reviewDateLabel } from "@/lib/content/reviewDate";
import { etsyFetch, etsyShopId } from "./public";

interface EtsyShopReview {
  shop_id: number;
  listing_id: number;
  transaction_id: number | null;
  rating: number;
  review: string | null;
  created_timestamp: number;
}

interface EtsyReviewPage {
  count: number;
  results: EtsyShopReview[];
}

export interface ImportableReview {
  etsyReviewId: string;
  rating: number;
  body: string;
  reviewedAt: string;
  dateLabel: string;
}

const PAGE_SIZE = 100;
const MAX_PAGES = 30;
const MAX_BODY_LENGTH = 1000;
const LOOKBACK_DAYS = 365;
export const ETSY_REVIEW_AUTHOR = "Etsy customer";

const NAMED_ENTITIES: Record<string, string> = { amp: "&", quot: '"', apos: "'", lt: "<", gt: ">", nbsp: " " };

function decodeEntities(text: string): string {
  return text.replace(/&(#x[0-9a-f]+|#\d+|[a-z]+);/gi, (match, entity: string) => {
    if (entity[0] === "#") {
      const code = entity[1].toLowerCase() === "x" ? parseInt(entity.slice(2), 16) : parseInt(entity.slice(1), 10);
      return Number.isFinite(code) && code > 0 && code <= 0x10ffff ? String.fromCodePoint(code) : match;
    }
    return NAMED_ENTITIES[entity.toLowerCase()] ?? match;
  });
}

function reviewKey(review: EtsyShopReview): string {
  return review.transaction_id ? String(review.transaction_id) : `${review.listing_id}-${review.created_timestamp}`;
}

function toImportable(review: EtsyShopReview): ImportableReview | null {
  if (review.rating < 4) return null;
  const body = decodeEntities(review.review ?? "").replace(/\s+/g, " ").trim();
  if (!body) return null;
  const reviewedAt = new Date(review.created_timestamp * 1000);
  return {
    etsyReviewId: reviewKey(review),
    rating: review.rating,
    body: body.length > MAX_BODY_LENGTH ? `${body.slice(0, MAX_BODY_LENGTH - 1).trimEnd()}…` : body,
    reviewedAt: reviewedAt.toISOString(),
    dateLabel: reviewDateLabel(reviewedAt),
  };
}

export async function fetchImportableEtsyReviews(now = new Date()) {
  const shopId = await etsyShopId();
  const minCreated = Math.floor(now.getTime() / 1000) - LOOKBACK_DAYS * 24 * 60 * 60;
  const seen = new Map<string, EtsyShopReview>();
  let maxCreated: number | undefined;

  for (let page = 0; page < MAX_PAGES; page += 1) {
    const { results } = await etsyFetch<EtsyReviewPage>(`/shops/${shopId}/reviews`, {
      limit: PAGE_SIZE,
      min_created: minCreated,
      max_created: maxCreated,
    });
    let added = 0;
    for (const review of results) {
      const key = reviewKey(review);
      if (seen.has(key)) continue;
      seen.set(key, review);
      added += 1;
    }
    if (results.length < PAGE_SIZE || added === 0) break;
    maxCreated = Math.min(...results.map((review) => review.created_timestamp));
  }

  const fetched = Array.from(seen.values());
  const importable = fetched.map(toImportable).filter((review): review is ImportableReview => review !== null);
  return { fetched: fetched.length, importable };
}
