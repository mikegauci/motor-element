import { createClient } from "@/lib/supabase/server";
import { DEFAULT_CONTENT } from "@/lib/content/defaults";
import { SITE_CONTENT_BUCKET } from "@/lib/content/images";
import { CONTENT_SCHEMAS, type ContentData, type ContentKey } from "@/lib/content/schemas";
import { reviewDateLabel } from "@/lib/content/reviewDate";
import type { EtsyListingRating, ImportableReview } from "@/lib/etsy/reviews";
import type { Json } from "@/types/supabase";
import type { QueryResult } from "./types";
import { requireServiceClient } from "@/lib/supabase/storage";
import { REVIEW_PHOTO_BUCKET } from "@/lib/reviews/photos";

const REVIEW_PHOTO_URL_SECONDS = 60 * 60;

interface AdminContent<K extends ContentKey> {
  data: ContentData<K>;
  updatedAt: string | null;
}

export interface AdminFaqItem {
  id: string;
  groupId: string;
  question: string;
  answer: string;
  position: number;
  homePosition: number | null;
  published: boolean;
}

export interface AdminFaqGroup {
  id: string;
  slug: string;
  title: string;
  position: number;
  items: AdminFaqItem[];
}

export interface AdminReview {
  id: string;
  authorName: string;
  rating: number;
  body: string;
  dateLabel: string;
  reviewedAt: string | null;
  verified: boolean;
  published: boolean;
  fromEtsy: boolean;
  orderId: string | null;
  incentivised: boolean;
  photoUrl: string | null;
  rewardCode: string | null;
  rewardSentAt: string | null;
  rewardError: string | null;
}

export async function getAdminContent<K extends ContentKey>(key: K): Promise<QueryResult<AdminContent<K>>> {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("site_content")
    .select("data, updated_at")
    .eq("key", key)
    .maybeSingle();
  if (error) return { data: null, error: error.message };
  const parsed = CONTENT_SCHEMAS[key].safeParse(data?.data);
  return {
    data: {
      data: (parsed.success ? parsed.data : DEFAULT_CONTENT[key]) as ContentData<K>,
      updatedAt: data?.updated_at ?? null,
    },
    error: null,
  };
}

export async function getAdminContentUpdatedAt(): Promise<QueryResult<Record<string, string>>> {
  const supabase = await createClient();
  const { data, error } = await supabase.from("site_content").select("key, updated_at");
  if (error) return { data: null, error: error.message };
  return { data: Object.fromEntries((data ?? []).map((row) => [row.key, row.updated_at])), error: null };
}

export async function saveContent<K extends ContentKey>(
  key: K,
  value: ContentData<K>,
  userId: string
): Promise<QueryResult<ContentData<K> | null>> {
  const supabase = await createClient();
  const { data: previous } = await supabase.from("site_content").select("data").eq("key", key).maybeSingle();
  const { error } = await supabase.from("site_content").upsert({
    key,
    data: value as unknown as Json,
    updated_at: new Date().toISOString(),
    updated_by: userId,
  });
  if (error) return { data: null, error: error.message };
  const parsedPrevious = CONTENT_SCHEMAS[key].safeParse(previous?.data);
  return { data: parsedPrevious.success ? (parsedPrevious.data as ContentData<K>) : null, error: null };
}

export async function removeSiteContentObjects(paths: string[]) {
  if (paths.length === 0) return;
  const supabase = await createClient();
  const { error } = await supabase.storage.from(SITE_CONTENT_BUCKET).remove(paths);
  if (error) console.error("[content] failed to remove replaced images", error.message);
}

export async function getAdminFaqGroups(): Promise<QueryResult<AdminFaqGroup[]>> {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("faq_groups")
    .select("id, slug, title, position, faq_items(id, group_id, question, answer, position, home_position, published)")
    .order("position");
  if (error) return { data: null, error: error.message };
  return {
    data: (data ?? []).map((group) => ({
      id: group.id,
      slug: group.slug,
      title: group.title,
      position: group.position,
      items: [...group.faq_items]
        .sort((a, b) => a.position - b.position)
        .map((item) => ({
          id: item.id,
          groupId: item.group_id,
          question: item.question,
          answer: item.answer,
          position: item.position,
          homePosition: item.home_position,
          published: item.published,
        })),
    })),
    error: null,
  };
}

async function setPositions(
  table: "faq_groups" | "faq_items",
  column: "position" | "home_position",
  orderedIds: string[]
): Promise<QueryResult<number>> {
  const supabase = await createClient();
  const results = await Promise.all(
    orderedIds.map((id, index) =>
      table === "faq_items"
        ? supabase.from("faq_items").update({ [column]: index }).eq("id", id)
        : supabase.from(table).update({ position: index }).eq("id", id)
    )
  );
  const failed = results.find((result) => result.error);
  if (failed?.error) return { data: null, error: failed.error.message };
  return { data: orderedIds.length, error: null };
}

export function reorderFaqGroups(orderedIds: string[]) {
  return setPositions("faq_groups", "position", orderedIds);
}

export function reorderFaqItems(orderedIds: string[]) {
  return setPositions("faq_items", "position", orderedIds);
}

export function reorderHomeFaqs(orderedIds: string[]) {
  return setPositions("faq_items", "home_position", orderedIds);
}

export async function createFaqGroup(slug: string, title: string): Promise<QueryResult<string>> {
  const supabase = await createClient();
  const { count } = await supabase.from("faq_groups").select("id", { count: "exact", head: true });
  const { data, error } = await supabase
    .from("faq_groups")
    .insert({ slug, title, position: count ?? 0 })
    .select("id")
    .single();
  if (error) {
    return { data: null, error: error.code === "23505" ? "That anchor is already used by another group." : error.message };
  }
  return { data: data.id, error: null };
}

export async function updateFaqGroup(id: string, slug: string, title: string): Promise<QueryResult<string>> {
  const supabase = await createClient();
  const { error } = await supabase.from("faq_groups").update({ slug, title }).eq("id", id);
  if (error) {
    return { data: null, error: error.code === "23505" ? "That anchor is already used by another group." : error.message };
  }
  return { data: id, error: null };
}

export async function deleteFaqGroup(id: string): Promise<QueryResult<string>> {
  const supabase = await createClient();
  const { count } = await supabase
    .from("faq_items")
    .select("id", { count: "exact", head: true })
    .eq("group_id", id);
  if (count) return { data: null, error: "Move or delete this group's questions first." };
  const { error } = await supabase.from("faq_groups").delete().eq("id", id);
  if (error) return { data: null, error: error.message };
  return { data: id, error: null };
}

export async function saveFaqItem(input: {
  id?: string;
  groupId: string;
  question: string;
  answer: string;
  published: boolean;
  showOnHome: boolean;
}): Promise<QueryResult<string>> {
  const supabase = await createClient();
  let current: { group_id: string; home_position: number | null } | null = null;
  if (input.id) {
    const { data, error } = await supabase
      .from("faq_items")
      .select("group_id, home_position")
      .eq("id", input.id)
      .maybeSingle();
    if (error) return { data: null, error: error.message };
    if (!data) return { data: null, error: "Question not found." };
    current = data;
  }

  let homePosition = current?.home_position ?? null;
  if (input.showOnHome && homePosition === null) {
    const { data } = await supabase
      .from("faq_items")
      .select("home_position")
      .not("home_position", "is", null)
      .order("home_position", { ascending: false })
      .limit(1);
    homePosition = (data?.[0]?.home_position ?? -1) + 1;
  }
  if (!input.showOnHome) homePosition = null;

  let position: number | undefined;
  if (!current || current.group_id !== input.groupId) {
    const { count } = await supabase
      .from("faq_items")
      .select("id", { count: "exact", head: true })
      .eq("group_id", input.groupId);
    position = count ?? 0;
  }

  const values = {
    group_id: input.groupId,
    question: input.question,
    answer: input.answer,
    published: input.published,
    home_position: homePosition,
    updated_at: new Date().toISOString(),
    ...(position === undefined ? {} : { position }),
  };

  const { data, error } = input.id
    ? await supabase.from("faq_items").update(values).eq("id", input.id).select("id").single()
    : await supabase.from("faq_items").insert(values).select("id").single();
  if (error) return { data: null, error: error.message };
  return { data: data.id, error: null };
}

export async function deleteFaqItem(id: string): Promise<QueryResult<string>> {
  const supabase = await createClient();
  const { error } = await supabase.from("faq_items").delete().eq("id", id);
  if (error) return { data: null, error: error.message };
  return { data: id, error: null };
}

async function reviewPhotoUrls(paths: Array<string | null>) {
  const wanted = paths.filter((path): path is string => !!path);
  const urls = new Map<string, string>();
  if (wanted.length === 0) return urls;
  const { data, error } = await requireServiceClient()
    .storage.from(REVIEW_PHOTO_BUCKET)
    .createSignedUrls(wanted, REVIEW_PHOTO_URL_SECONDS);
  if (error) {
    console.error("[content] review photo urls failed", error.message);
    return urls;
  }
  for (const entry of data ?? []) {
    if (entry.path && entry.signedUrl) urls.set(entry.path, entry.signedUrl);
  }
  return urls;
}

export async function getAdminReviews(): Promise<QueryResult<AdminReview[]>> {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("reviews")
    .select(
      "id, author_name, rating, body, date_label, reviewed_at, verified, published, etsy_review_id, order_id, incentivised, photo_path, reward_promotion_code, reward_sent_at, reward_error"
    )
    .order("reviewed_at", { ascending: false, nullsFirst: false })
    .order("created_at", { ascending: false });
  if (error) return { data: null, error: error.message };
  const photoUrls = await reviewPhotoUrls((data ?? []).map((row) => row.photo_path));
  return {
    data: (data ?? []).map((row) => ({
      id: row.id,
      authorName: row.author_name,
      rating: row.rating,
      body: row.body,
      dateLabel: row.date_label,
      reviewedAt: row.reviewed_at,
      verified: row.verified,
      published: row.published,
      fromEtsy: row.etsy_review_id !== null,
      orderId: row.order_id,
      incentivised: row.incentivised,
      photoUrl: row.photo_path ? photoUrls.get(row.photo_path) ?? null : null,
      rewardCode: row.reward_promotion_code,
      rewardSentAt: row.reward_sent_at,
      rewardError: row.reward_error,
    })),
    error: null,
  };
}

export async function saveReview(input: {
  id?: string;
  authorName: string;
  rating: number;
  body: string;
  reviewedAt: string;
  verified: boolean;
  published: boolean;
}): Promise<QueryResult<string>> {
  const supabase = await createClient();
  const reviewedAt = new Date(`${input.reviewedAt}T00:00:00Z`);
  const values = {
    author_name: input.authorName,
    rating: input.rating,
    body: input.body,
    reviewed_at: reviewedAt.toISOString(),
    date_label: reviewDateLabel(reviewedAt),
    verified: input.verified,
    published: input.published,
    updated_at: new Date().toISOString(),
  };
  if (input.id) {
    const { data, error } = await supabase.from("reviews").update(values).eq("id", input.id).select("id").single();
    if (error) return { data: null, error: error.message };
    return { data: data.id, error: null };
  }
  const { data, error } = await supabase.from("reviews").insert(values).select("id").single();
  if (error) return { data: null, error: error.message };
  return { data: data.id, error: null };
}

export async function insertEtsyReviews(
  reviews: ImportableReview[],
  names: Map<string, string>,
  defaultName: string
): Promise<QueryResult<number>> {
  if (reviews.length === 0) return { data: 0, error: null };
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("reviews")
    .upsert(
      reviews.map((review) => ({
        author_name: names.get(review.etsyReviewId) ?? defaultName,
        rating: review.rating,
        body: review.body,
        date_label: review.dateLabel,
        reviewed_at: review.reviewedAt,
        etsy_review_id: review.etsyReviewId,
        etsy_listing_id: review.etsyListingId,
        verified: false,
        published: false,
      })),
      { onConflict: "etsy_review_id", ignoreDuplicates: true }
    )
    .select("id");
  if (error) return { data: null, error: error.message };
  return { data: data?.length ?? 0, error: null };
}

export async function saveEtsyListingRatings(ratings: EtsyListingRating[]): Promise<QueryResult<number>> {
  if (ratings.length === 0) return { data: 0, error: null };
  const refreshedAt = new Date().toISOString();
  const { error } = await requireServiceClient()
    .from("etsy_listing_ratings")
    .upsert(
      ratings.map((rating) => ({
        listing_id: rating.listingId,
        rating_count: rating.ratingCount,
        rating_sum: rating.ratingSum,
        refreshed_at: refreshedAt,
      })),
      { onConflict: "listing_id" }
    );
  if (error) return { data: null, error: error.message };
  return { data: ratings.length, error: null };
}

export async function nameDefaultEtsyReviews(
  names: Map<string, string>,
  defaultName: string
): Promise<QueryResult<number>> {
  if (names.size === 0) return { data: 0, error: null };
  const supabase = await createClient();
  let named = 0;
  for (const [etsyReviewId, authorName] of Array.from(names.entries())) {
    const { data, error } = await supabase
      .from("reviews")
      .update({ author_name: authorName })
      .eq("etsy_review_id", etsyReviewId)
      .eq("author_name", defaultName)
      .select("id");
    if (error) return { data: null, error: error.message };
    named += data?.length ?? 0;
  }
  return { data: named, error: null };
}

export async function setReviewPublished(id: string, published: boolean): Promise<QueryResult<string>> {
  const supabase = await createClient();
  const { error } = await supabase.from("reviews").update({ published }).eq("id", id);
  if (error) return { data: null, error: error.message };
  return { data: id, error: null };
}

export async function deleteReview(id: string): Promise<QueryResult<string>> {
  const supabase = await createClient();
  const { error } = await supabase.from("reviews").delete().eq("id", id);
  if (error) return { data: null, error: error.message };
  return { data: id, error: null };
}
