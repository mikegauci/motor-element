import { reviewDateLabel } from "@/lib/content/reviewDate";
import { EtsyNotConnectedError, etsyShopFetch } from "./client";
import { etsyFetch, etsyShopId } from "./public";

interface EtsyShopReview {
  shop_id: number;
  listing_id: number;
  transaction_id: number | null;
  rating: number;
  review: string | null;
  image_url_fullxfull: string | null;
  created_timestamp: number;
}

interface EtsyReviewPage {
  count: number;
  results: EtsyShopReview[];
}

export interface ImportableReview {
  etsyReviewId: string;
  etsyListingId: string;
  rating: number;
  body: string;
  reviewedAt: string;
  dateLabel: string;
  imageUrl: string | null;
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
  const body = decodeEntities(review.review ?? "").replace(/\s+/g, " ").trim();
  if (!body) return null;
  const reviewedAt = new Date(review.created_timestamp * 1000);
  return {
    etsyReviewId: reviewKey(review),
    etsyListingId: String(review.listing_id),
    rating: review.rating,
    body: body.length > MAX_BODY_LENGTH ? `${body.slice(0, MAX_BODY_LENGTH - 1).trimEnd()}…` : body,
    reviewedAt: reviewedAt.toISOString(),
    dateLabel: reviewDateLabel(reviewedAt),
    imageUrl: review.image_url_fullxfull || null,
  };
}

export interface EtsyListingRating {
  listingId: string;
  ratingCount: number;
  ratingSum: number;
}

function listingRatings(reviews: EtsyShopReview[]): EtsyListingRating[] {
  const totals = new Map<string, EtsyListingRating>();
  for (const review of reviews) {
    if (!Number.isInteger(review.rating) || review.rating < 1 || review.rating > 5) continue;
    const listingId = String(review.listing_id);
    const total = totals.get(listingId) ?? { listingId, ratingCount: 0, ratingSum: 0 };
    total.ratingCount += 1;
    total.ratingSum += review.rating;
    totals.set(listingId, total);
  }
  return Array.from(totals.values());
}

export async function fetchImportableEtsyReviews(now = new Date()) {
  const shopId = await etsyShopId();
  const minCreated = Math.floor(now.getTime() / 1000) - LOOKBACK_DAYS * 24 * 60 * 60;
  const seen = new Map<string, EtsyShopReview>();
  let maxCreated: number | undefined;

  for (let page = 0; page < MAX_PAGES; page += 1) {
    const { results } = await etsyFetch<EtsyReviewPage>(`/shops/${shopId}/reviews`, {
      limit: PAGE_SIZE,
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
  const recent = fetched.filter((review) => review.created_timestamp >= minCreated);
  const importable = recent.map(toImportable).filter((review): review is ImportableReview => review !== null);
  return { fetched: recent.length, importable, ratings: listingRatings(fetched) };
}

interface EtsyTransaction {
  receipt_id: number;
}

interface EtsyReceipt {
  name: string | null;
}

const NAME_LOOKUP_BATCH = 5;
const LEADING_NON_LETTERS = new RegExp("^[^\\p{L}]+", "u");
const EDGE_NON_LETTERS = new RegExp("^[^\\p{L}]+|[^\\p{L}.'-]+$", "gu");
const HAS_LETTER = new RegExp("\\p{L}", "u");
const NAME_SUFFIXES = new Set(["jr", "sr", "ii", "iii", "iv"]);

function capitalize(word: string): string {
  if (word !== word.toLowerCase() && word !== word.toUpperCase()) return word;
  return word.charAt(0).toUpperCase() + word.slice(1).toLowerCase();
}

function shortBuyerName(fullName: string): string | null {
  const parts = fullName
    .replace(/[([{].*?([)\]}]|$)/g, " ")
    .split(/[\s,]+/)
    .map((part) => part.replace(EDGE_NON_LETTERS, ""))
    .filter((part) => HAS_LETTER.test(part) && !NAME_SUFFIXES.has(part.toLowerCase().replace(/\.$/, "")));
  if (parts.length === 0) return null;
  const first = capitalize(parts[0]);
  if (parts.length === 1) return first;
  const initial = parts[parts.length - 1].replace(LEADING_NON_LETTERS, "").charAt(0).toUpperCase();
  return `${first} ${initial}.`;
}

async function buyerNameFor(transactionId: string): Promise<string | null> {
  const transaction = await etsyShopFetch<EtsyTransaction>(`/transactions/${transactionId}`);
  const receipt = await etsyShopFetch<EtsyReceipt>(`/receipts/${transaction.receipt_id}`);
  return receipt.name ? shortBuyerName(receipt.name) : null;
}

export async function fetchEtsyBuyerNames(etsyReviewIds: string[]) {
  const names = new Map<string, string>();
  const transactionIds = etsyReviewIds.filter((id) => /^\d+$/.test(id));
  let failed = 0;
  let connected = true;

  let start = 0;
  while (start < transactionIds.length) {
    const batch = transactionIds.slice(start, start + (start === 0 ? 1 : NAME_LOOKUP_BATCH));
    start += batch.length;
    const results = await Promise.allSettled(batch.map(buyerNameFor));
    results.forEach((result, index) => {
      if (result.status === "fulfilled") {
        if (result.value) names.set(batch[index], result.value);
      } else if (result.reason instanceof EtsyNotConnectedError) {
        connected = false;
      } else {
        failed += 1;
      }
    });
    if (!connected) return { names, connected, failed: transactionIds.length - names.size };
  }

  return { names, connected, failed };
}
