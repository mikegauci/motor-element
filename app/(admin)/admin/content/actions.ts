"use server";

import { revalidatePath, updateTag } from "next/cache";
import { z } from "zod";
import { adminAction, fail, ok } from "@/lib/admin/action";
import {
  CONTENT_KEYS,
  CONTENT_SCHEMAS,
  faqItemSchema,
  reviewSchema,
  type ContentData,
  type ContentKey,
} from "@/lib/content/schemas";
import { FAQ_TAG, REVIEWS_TAG, contentTag } from "@/lib/content/tags";
import { siteContentPathFromUrl } from "@/lib/content/images";
import { EtsyApiError } from "@/lib/etsy/public";
import { attachEtsyReviewPhotos } from "@/lib/etsy/reviewPhotos";
import { ETSY_REVIEW_AUTHOR, fetchEtsyBuyerNames, fetchImportableEtsyReviews } from "@/lib/etsy/reviews";
import { captureServerError } from "@/lib/observability/server";
import {
  createFaqGroup,
  deleteFaqGroup,
  deleteFaqItem,
  deleteReview,
  insertEtsyReviews,
  nameDefaultEtsyReviews,
  removeSiteContentObjects,
  reorderFaqGroups,
  reorderFaqItems,
  reorderHomeFaqs,
  saveContent,
  saveEtsyListingRatings,
  saveFaqItem,
  saveReview,
  setReviewPublished,
  updateFaqGroup,
} from "@/lib/supabase/queries/content";

function replacedHeroImages(previous: ContentData<"hero"> | null, next: ContentData<"hero">) {
  if (!previous) return [];
  const kept = new Set([next.mobileImage.src, next.desktopImage.src]);
  return [previous.mobileImage.src, previous.desktopImage.src]
    .filter((src) => !kept.has(src))
    .map(siteContentPathFromUrl)
    .filter((path): path is string => path !== null);
}

function describeIssue(issue: z.core.$ZodIssue) {
  const path = issue.path.map((part) => (typeof part === "number" ? `#${part + 1}` : String(part))).join(" › ");
  return path ? `${path}: ${issue.message}` : issue.message;
}

export const saveContentAction = adminAction(
  "saveContent",
  z.object({ key: z.enum(CONTENT_KEYS as [ContentKey, ...ContentKey[]]), data: z.unknown() }),
  async ({ key, data }, { user }) => {
    const parsed = CONTENT_SCHEMAS[key].safeParse(data);
    if (!parsed.success) return fail(describeIssue(parsed.error.issues[0]));
    const { data: previous, error } = await saveContent(key, parsed.data as ContentData<typeof key>, user.id);
    if (error) return fail(error);
    if (key === "hero") {
      await removeSiteContentObjects(
        replacedHeroImages(previous as ContentData<"hero"> | null, parsed.data as ContentData<"hero">)
      );
    }
    updateTag(contentTag(key));
    revalidatePath("/admin/content", "layout");
    return ok(undefined, "Saved and published");
  }
);

function revalidateFaqs() {
  updateTag(FAQ_TAG);
  revalidatePath("/admin/content/faq");
}

function revalidateReviews() {
  updateTag(REVIEWS_TAG);
  revalidatePath("/admin/content/reviews");
}

const orderedIds = z.array(z.uuid()).min(1).max(500);

const groupInput = z.object({
  slug: z
    .string()
    .trim()
    .min(1, "Required")
    .max(40)
    .regex(/^[a-z0-9-]+$/, "Lowercase letters, numbers and dashes only"),
  title: z.string().trim().min(1, "Required").max(80),
});

export const createFaqGroupAction = adminAction(
  "createFaqGroup",groupInput, async ({ slug, title }) => {
  const { error } = await createFaqGroup(slug, title);
  if (error) return fail(error);
  revalidateFaqs();
  return ok(undefined, "Group added");
});

export const updateFaqGroupAction = adminAction(
  "updateFaqGroup",
  groupInput.extend({ id: z.uuid() }),
  async ({ id, slug, title }) => {
    const { error } = await updateFaqGroup(id, slug, title);
    if (error) return fail(error);
    revalidateFaqs();
    return ok(undefined, "Group saved");
  }
);

export const deleteFaqGroupAction = adminAction(
  "deleteFaqGroup",z.object({ id: z.uuid() }), async ({ id }) => {
  const { error } = await deleteFaqGroup(id);
  if (error) return fail(error);
  revalidateFaqs();
  return ok(undefined, "Group deleted");
});

export const reorderFaqGroupsAction = adminAction(
  "reorderFaqGroups",z.object({ orderedIds }), async (input) => {
  const { error } = await reorderFaqGroups(input.orderedIds);
  if (error) return fail(error);
  revalidateFaqs();
  return ok(undefined, "Order saved");
});

export const saveFaqItemAction = adminAction(
  "saveFaqItem",
  faqItemSchema.extend({
    id: z.uuid().optional(),
    groupId: z.uuid(),
    published: z.boolean(),
    showOnHome: z.boolean(),
  }),
  async (input) => {
    const { error } = await saveFaqItem(input);
    if (error) return fail(error);
    revalidateFaqs();
    return ok(undefined, input.id ? "Question saved" : "Question added");
  }
);

export const deleteFaqItemAction = adminAction(
  "deleteFaqItem",z.object({ id: z.uuid() }), async ({ id }) => {
  const { error } = await deleteFaqItem(id);
  if (error) return fail(error);
  revalidateFaqs();
  return ok(undefined, "Question deleted");
});

export const reorderFaqItemsAction = adminAction(
  "reorderFaqItems",z.object({ orderedIds }), async (input) => {
  const { error } = await reorderFaqItems(input.orderedIds);
  if (error) return fail(error);
  revalidateFaqs();
  return ok(undefined, "Order saved");
});

export const reorderHomeFaqsAction = adminAction(
  "reorderHomeFaqs",z.object({ orderedIds }), async (input) => {
  const { error } = await reorderHomeFaqs(input.orderedIds);
  if (error) return fail(error);
  revalidateFaqs();
  return ok(undefined, "Homepage order saved");
});

export const saveReviewAction = adminAction(
  "saveReview",
  reviewSchema.extend({ id: z.uuid().optional() }),
  async (input) => {
    const { error } = await saveReview(input);
    if (error) return fail(error);
    revalidateReviews();
    return ok(undefined, input.id ? "Review saved" : "Review added");
  }
);

export const setReviewPublishedAction = adminAction(
  "setReviewPublished",
  z.object({ id: z.uuid(), published: z.boolean() }),
  async ({ id, published }) => {
    const { error } = await setReviewPublished(id, published);
    if (error) return fail(error);
    revalidateReviews();
    return ok(undefined, published ? "Review published" : "Review hidden");
  }
);

export const deleteReviewAction = adminAction(
  "deleteReview",z.object({ id: z.uuid() }), async ({ id }) => {
  const { error } = await deleteReview(id);
  if (error) return fail(error);
  revalidateReviews();
  return ok(undefined, "Review deleted");
});

function plural(count: number, word: string): string {
  return `${count} ${word}${count === 1 ? "" : "s"}`;
}

export const importEtsyReviewsAction = adminAction(
  "importEtsyReviews",z.object({}), async () => {
  try {
    const { fetched, importable, ratings } = await fetchImportableEtsyReviews();
    const { error: ratingsError } = await saveEtsyListingRatings(ratings);
    if (ratingsError) throw new Error(ratingsError);
    const { names, connected, failed } = await fetchEtsyBuyerNames(importable.map((review) => review.etsyReviewId));
    if (failed > 0) {
      await captureServerError(new Error("Etsy buyer name lookup failed"), "etsy_reviews", {
        code: connected ? "name_lookup_failed" : "not_connected",
        failed,
      });
    }
    const { data: imported, error } = await insertEtsyReviews(importable, names, ETSY_REVIEW_AUTHOR);
    if (error || imported === null) throw new Error(error ?? "Could not save Etsy reviews");
    const { data: named, error: nameError } = await nameDefaultEtsyReviews(names, ETSY_REVIEW_AUTHOR);
    if (nameError || named === null) throw new Error(nameError ?? "Could not save Etsy names");
    const photos = await attachEtsyReviewPhotos(importable);
    if (photos.failed > 0) {
      await captureServerError(new Error("Etsy review photo import failed"), "etsy_reviews", {
        code: "photo_failed",
        failed: photos.failed,
      });
    }
    revalidateReviews();
    const skipped = fetched - imported;
    const parts = [`Imported ${plural(imported, "new review")} (${skipped} skipped)`];
    if (named > 0) parts.push(`Added names to ${plural(named, "earlier review")}`);
    parts.push(`Updated star totals from ${plural(ratings.reduce((sum, rating) => sum + rating.ratingCount, 0), "Etsy rating")}`);
    if (photos.attached > 0) parts.push(`Added ${plural(photos.attached, "photo")}`);
    if (photos.failed > 0) parts.push(`${plural(photos.failed, "photo")} could not be copied`);
    if (!connected) parts.push("Connect Etsy in the Studio to add buyer names");
    else if (failed > 0) parts.push(`${plural(failed, "name")} could not be loaded`);
    const summary = `${parts.join(". ")}.`;
    return ok({ imported, skipped, named, photos: photos.attached, summary }, summary);
  } catch (error) {
    await captureServerError(error, "etsy_reviews", {
      code: error instanceof EtsyApiError ? error.code : "save_failed",
      status: error instanceof EtsyApiError ? error.status : undefined,
    });
    if (error instanceof EtsyApiError) return fail(error.message);
    return fail("The Etsy reviews could not be saved. Try again.");
  }
});
