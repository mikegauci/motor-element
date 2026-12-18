import { NextResponse } from "next/server";
import { REVIEW_PHOTO_BUCKET } from "@/lib/reviews/photos";
import { requireServiceClient } from "@/lib/supabase/storage";
import { captureServerError, withErrorCapture } from "@/lib/observability/server";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const CONTENT_TYPES: Record<string, string> = { jpg: "image/jpeg", jpeg: "image/jpeg", png: "image/png", webp: "image/webp" };

function notFound() {
  return new NextResponse(null, { status: 404, headers: { "Cache-Control": "public, max-age=300" } });
}

async function handler(_request: Request, { params: pendingParams }: { params: Promise<{ id: string }> }) {
  const params = await pendingParams;
  if (!UUID.test(params.id)) return notFound();
  const supabase = requireServiceClient();
  const { data: review, error } = await supabase
    .from("reviews")
    .select("photo_path")
    .eq("id", params.id)
    .eq("published", true)
    .maybeSingle();
  if (error) {
    await captureServerError(error, "route", { step: "review_photo" });
    return new NextResponse(null, { status: 500 });
  }
  if (!review?.photo_path) return notFound();

  const { data: file, error: downloadError } = await supabase.storage.from(REVIEW_PHOTO_BUCKET).download(review.photo_path);
  if (downloadError || !file) return notFound();

  const ext = review.photo_path.split(".").pop()?.toLowerCase() ?? "";
  return new NextResponse(file.stream(), {
    headers: {
      "Content-Type": CONTENT_TYPES[ext] ?? "application/octet-stream",
      "Cache-Control": "public, max-age=3600, s-maxage=86400, stale-while-revalidate=86400",
      "X-Content-Type-Options": "nosniff",
    },
  });
}

export const GET = withErrorCapture("route", handler);
