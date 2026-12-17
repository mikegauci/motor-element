import sharp from "sharp";
import { REVIEW_PHOTO_BUCKET } from "@/lib/reviews/photos";
import { requireServiceClient } from "@/lib/supabase/storage";
import type { ImportableReview } from "./reviews";

const ETSY_IMAGE_HOST = "i.etsystatic.com";
const MAX_DOWNLOAD_BYTES = 20 * 1024 * 1024;
const MAX_PHOTO_EDGE = 1600;

function isEtsyImage(url: string): boolean {
  try {
    const parsed = new URL(url);
    return parsed.protocol === "https:" && parsed.hostname === ETSY_IMAGE_HOST;
  } catch {
    return false;
  }
}

async function downloadPhoto(url: string): Promise<Buffer> {
  const res = await fetch(url, { cache: "no-store" });
  if (!res.ok) throw new Error(`Etsy image ${res.status}`);
  const bytes = Buffer.from(await res.arrayBuffer());
  if (bytes.length > MAX_DOWNLOAD_BYTES) throw new Error("Etsy image too large");
  return sharp(bytes)
    .rotate()
    .resize(MAX_PHOTO_EDGE, MAX_PHOTO_EDGE, { fit: "inside", withoutEnlargement: true })
    .jpeg({ quality: 82, mozjpeg: true })
    .toBuffer();
}

export async function attachEtsyReviewPhotos(reviews: ImportableReview[]) {
  const withImages = reviews.filter((review) => review.imageUrl && isEtsyImage(review.imageUrl));
  if (withImages.length === 0) return { attached: 0, failed: 0 };

  const supabase = requireServiceClient();
  const { data, error } = await supabase
    .from("reviews")
    .select("id, etsy_review_id")
    .in(
      "etsy_review_id",
      withImages.map((review) => review.etsyReviewId)
    )
    .is("photo_path", null);
  if (error) throw new Error(`Loading Etsy reviews failed: ${error.message}`);

  const imageById = new Map(withImages.map((review) => [review.etsyReviewId, review.imageUrl as string]));
  let attached = 0;
  let failed = 0;

  for (const row of data ?? []) {
    const imageUrl = row.etsy_review_id ? imageById.get(row.etsy_review_id) : undefined;
    if (!imageUrl) continue;
    try {
      const photo = await downloadPhoto(imageUrl);
      const path = `${row.id}.jpg`;
      const { error: uploadError } = await supabase.storage
        .from(REVIEW_PHOTO_BUCKET)
        .upload(path, photo, { contentType: "image/jpeg", upsert: true });
      if (uploadError) throw new Error(uploadError.message);
      const { error: updateError } = await supabase.from("reviews").update({ photo_path: path }).eq("id", row.id);
      if (updateError) throw new Error(updateError.message);
      attached += 1;
    } catch (photoError) {
      console.error("[etsy] review photo failed", row.id, photoError instanceof Error ? photoError.message : photoError);
      failed += 1;
    }
  }

  return { attached, failed };
}
