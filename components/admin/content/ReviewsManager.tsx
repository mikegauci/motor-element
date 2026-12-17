"use client";

import { useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Download, Pencil, Plus, Star, Trash2 } from "lucide-react";
import {
  deleteReviewAction,
  importEtsyReviewsAction,
  saveReviewAction,
  setReviewPublishedAction,
} from "@/app/(admin)/admin/content/actions";
import type { AdminReview } from "@/lib/supabase/queries/content";
import { reviewDateInputValue } from "@/lib/content/reviewDate";
import { Modal } from "@/components/admin/ui/Modal";
import { ConfirmDialog } from "@/components/admin/ui/ConfirmDialog";
import { StatusBadge } from "@/components/admin/ui/StatusBadge";
import { buttonClass, inputClass, labelClass } from "@/components/admin/ui/classes";
import { useAdminAction } from "@/components/admin/ui/useAdminAction";
import { TextInput, Toggle } from "./fields";

interface ReviewDraft {
  id?: string;
  authorName: string;
  rating: number;
  body: string;
  reviewedAt: string;
  verified: boolean;
  published: boolean;
}

type ReviewFilter = "all" | "published" | "hidden";

const FILTERS: { value: ReviewFilter; label: string }[] = [
  { value: "all", label: "All" },
  { value: "published", label: "Published" },
  { value: "hidden", label: "Hidden" },
];

function today() {
  return new Date().toISOString().slice(0, 10);
}

function Stars({ rating }: { rating: number }) {
  return (
    <span className="flex gap-0.5" aria-label={`${rating} out of 5 stars`}>
      {Array.from({ length: 5 }).map((_, index) => (
        <Star
          key={index}
          size={14}
          aria-hidden
          className={index < rating ? "fill-ignition text-ignition" : "text-border"}
        />
      ))}
    </span>
  );
}

function rewardLabel(review: AdminReview) {
  if (review.rewardSentAt) return `Code ${review.rewardCode} emailed`;
  if (review.rewardError?.startsWith("skipped_")) {
    return `Code ${review.rewardCode ?? "not created"}, not emailed (${review.rewardError.slice(8).replace(/_/g, " ")})`;
  }
  if (review.rewardError) return `Code ${review.rewardCode ?? "not created"}, email failed, retrying`;
  return review.rewardCode ? `Code ${review.rewardCode} sending` : "Code pending";
}

function ReviewSource({ review }: { review: AdminReview }) {
  if (!review.orderId && !review.photoUrl) return null;
  return (
    <div className="mt-2 flex flex-wrap items-start gap-3">
      {review.photoUrl && (
        <a href={review.photoUrl} target="_blank" rel="noreferrer" className="shrink-0">
          <Image
            src={review.photoUrl}
            alt={`Photo from ${review.authorName}`}
            width={64}
            height={64}
            unoptimized
            className="h-16 w-16 border border-border object-cover"
          />
        </a>
      )}
      {review.orderId && (
        <div className="flex flex-col gap-0.5 font-body text-xs text-muted">
          <span>
            Source: review request, order{" "}
            <Link href={`/admin/orders/${review.orderId}`} className="text-white underline underline-offset-2">
              #{review.orderId.slice(0, 8).toUpperCase()}
            </Link>
          </span>
          <span>{rewardLabel(review)}</span>
          {review.incentivised && <span>Shows &ldquo;Received a discount code for reviewing&rdquo; when published</span>}
        </div>
      )}
    </div>
  );
}

export function ReviewsManager({ reviews }: { reviews: AdminReview[] }) {
  const router = useRouter();
  const refresh = () => router.refresh();
  const [draft, setDraft] = useState<ReviewDraft | null>(null);
  const [pendingDelete, setPendingDelete] = useState<AdminReview | null>(null);
  const [filter, setFilter] = useState<ReviewFilter>("all");
  const [importSummary, setImportSummary] = useState<string | null>(null);

  const save = useAdminAction(saveReviewAction, {
    onSuccess: () => {
      setDraft(null);
      refresh();
    },
  });
  const publish = useAdminAction(setReviewPublishedAction, { onSuccess: refresh });
  const importEtsy = useAdminAction(importEtsyReviewsAction, {
    onSuccess: ({ imported, summary }) => {
      setImportSummary(summary);
      if (imported > 0) setFilter("hidden");
      refresh();
    },
  });
  const remove = useAdminAction(deleteReviewAction, {
    onSuccess: () => {
      setPendingDelete(null);
      refresh();
    },
  });
  const busy = publish.pending;
  const counts = {
    all: reviews.length,
    published: reviews.filter((review) => review.published).length,
    hidden: reviews.filter((review) => !review.published).length,
  };
  const visible = reviews.filter((review) =>
    filter === "all" ? true : filter === "published" ? review.published : !review.published
  );

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-col gap-3 border border-border p-4">
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() =>
              setDraft({ authorName: "", rating: 5, body: "", reviewedAt: today(), verified: true, published: true })
            }
            className={buttonClass.primary}
          >
            <Plus className="h-4 w-4" aria-hidden />
            Add review
          </button>
          <button
            type="button"
            onClick={() => {
              setImportSummary(null);
              importEtsy.run({});
            }}
            disabled={importEtsy.pending}
            className={buttonClass.secondary}
          >
            <Download className="h-4 w-4" aria-hidden />
            {importEtsy.pending ? "Importing…" : "Import from Etsy"}
          </button>
        </div>
        <p className="font-body text-xs text-muted">
          Adds new Etsy reviews with text from the last 12 months, hidden, named by the buyer&rsquo;s first name and last
          initial. Check them, then publish the ones you want. Names you edited are never changed. It also refreshes
          each product&rsquo;s star rating in search results from every Etsy rating on its listings, so run it now and then.
        </p>
        {importSummary && (
          <p role="status" className="font-body text-sm text-white">
            {importSummary}
          </p>
        )}
        <p className="font-body text-xs text-muted">
          The term &lsquo;Etsy&rsquo; is a trademark of Etsy, Inc. This Application uses Etsy&rsquo;s API, but is not
          endorsed or certified by Etsy.
        </p>
      </div>

      {reviews.length > 0 && (
        <div role="tablist" aria-label="Filter reviews" className="flex flex-wrap gap-2">
          {FILTERS.map((option) => (
            <button
              key={option.value}
              type="button"
              role="tab"
              aria-selected={filter === option.value}
              onClick={() => setFilter(option.value)}
              className={filter === option.value ? buttonClass.primary : buttonClass.ghost}
            >
              {option.label} ({counts[option.value]})
            </button>
          ))}
        </div>
      )}

      {reviews.length === 0 ? (
        <div className="border border-dashed border-border px-6 py-12 text-center font-body text-sm text-muted">
          No reviews yet. The homepage reviews section is hidden until one is published.
        </div>
      ) : visible.length === 0 ? (
        <div className="border border-dashed border-border px-6 py-12 text-center font-body text-sm text-muted">
          No {filter} reviews.
        </div>
      ) : (
        <ul className="flex flex-col divide-y divide-border border border-border">
          {visible.map((review) => (
            <li key={review.id} className="flex flex-col gap-3 px-4 py-4 sm:flex-row sm:items-start">
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="font-sub text-sm font-bold uppercase tracking-widest text-white">
                    {review.authorName}
                  </span>
                  <Stars rating={review.rating} />
                  {review.dateLabel && <span className="font-body text-xs text-muted">{review.dateLabel}</span>}
                  {review.verified && <StatusBadge tone="neutral">Verified</StatusBadge>}
                  {review.fromEtsy && <StatusBadge tone="info">Etsy import</StatusBadge>}
                  <StatusBadge tone={review.published ? "success" : "warning"}>
                    {review.published ? "Published" : review.orderId ? "Awaiting approval" : "Hidden"}
                  </StatusBadge>
                </div>
                <p className="mt-1 font-body text-sm text-white/80">&ldquo;{review.body}&rdquo;</p>
                <ReviewSource review={review} />
              </div>
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() => publish.run({ id: review.id, published: !review.published })}
                  disabled={busy}
                  className={buttonClass.ghost}
                >
                  {review.published ? "Hide" : "Publish"}
                </button>
                <button
                  type="button"
                  onClick={() =>
                    setDraft({
                      id: review.id,
                      authorName: review.authorName,
                      rating: review.rating,
                      body: review.body,
                      reviewedAt: reviewDateInputValue(review.reviewedAt) || today(),
                      verified: review.verified,
                      published: review.published,
                    })
                  }
                  className={buttonClass.ghost}
                >
                  <Pencil className="h-3.5 w-3.5" aria-hidden />
                  Edit
                </button>
                <button
                  type="button"
                  onClick={() => setPendingDelete(review)}
                  aria-label={`Delete review by ${review.authorName}`}
                  className={buttonClass.ghost}
                >
                  <Trash2 className="h-3.5 w-3.5" aria-hidden />
                </button>
              </div>
            </li>
          ))}
        </ul>
      )}

      <Modal open={draft !== null} onClose={() => setDraft(null)} title={draft?.id ? "Edit review" : "Add review"}>
        {draft && (
          <div className="flex flex-col gap-4">
            <div className="grid gap-4 sm:grid-cols-2">
              <TextInput
                label="Name"
                value={draft.authorName}
                onChange={(authorName) => setDraft({ ...draft, authorName })}
                maxLength={80}
                placeholder="e.g. Matthew S."
              />
              <TextInput
                label="Review date"
                type="date"
                value={draft.reviewedAt}
                onChange={(reviewedAt) => setDraft({ ...draft, reviewedAt })}
                hint="Shown as month and year. Newest reviews show first."
              />
            </div>
            <div className="flex flex-col gap-1.5">
              <label htmlFor="review-rating" className={labelClass}>
                Rating
              </label>
              <select
                id="review-rating"
                value={draft.rating}
                onChange={(event) => setDraft({ ...draft, rating: Number(event.target.value) })}
                className={inputClass}
              >
                {[5, 4, 3, 2, 1].map((rating) => (
                  <option key={rating} value={rating}>
                    {rating} star{rating === 1 ? "" : "s"}
                  </option>
                ))}
              </select>
            </div>
            <TextInput
              label="Review"
              value={draft.body}
              onChange={(body) => setDraft({ ...draft, body })}
              maxLength={1000}
              rows={5}
            />
            <div className="flex flex-wrap gap-6">
              <Toggle label="Verified buyer" checked={draft.verified} onChange={(verified) => setDraft({ ...draft, verified })} />
              <Toggle label="Published" checked={draft.published} onChange={(published) => setDraft({ ...draft, published })} />
            </div>
            <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
              <button type="button" onClick={() => setDraft(null)} className={buttonClass.secondary}>
                Cancel
              </button>
              <button type="button" onClick={() => save.run(draft)} disabled={save.pending} className={buttonClass.primary}>
                Save
              </button>
            </div>
          </div>
        )}
      </Modal>

      <ConfirmDialog
        open={pendingDelete !== null}
        title="Delete review?"
        description={
          pendingDelete
            ? `The review by ${pendingDelete.authorName} will be removed. To hide it temporarily, use Hide instead.`
            : undefined
        }
        confirmLabel="Delete"
        tone="danger"
        pending={remove.pending}
        onCancel={() => setPendingDelete(null)}
        onConfirm={() => pendingDelete && remove.run({ id: pendingDelete.id })}
      />
    </div>
  );
}
