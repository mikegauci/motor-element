import { Star } from "lucide-react";

export interface ProductRatingSummary {
  value: number;
  count: number;
}

function formatRating(value: number) {
  return Number.isInteger(value) ? value.toFixed(1) : String(value);
}

export default function ProductRating({
  rating,
  reviewsHref,
}: {
  rating: ProductRatingSummary;
  reviewsHref?: string;
}) {
  const value = formatRating(rating.value);
  const count = `${rating.count.toLocaleString("en-US")} rating${rating.count === 1 ? "" : "s"}`;
  const content = (
    <>
      <span className="flex text-ignition" aria-hidden>
        {Array.from({ length: 5 }, (_, i) => (
          <Star key={i} size={16} fill={i < Math.round(rating.value) ? "currentColor" : "none"} />
        ))}
      </span>
      <span className="font-body text-sm text-white">{value}</span>
      <span className="font-body text-sm text-muted">({count})</span>
    </>
  );
  const label = `Rated ${value} out of 5 from ${count}`;

  return reviewsHref ? (
    <a
      href={reviewsHref}
      aria-label={`${label}. Read reviews`}
      className="mt-2 inline-flex items-center gap-2 hover:underline"
    >
      {content}
    </a>
  ) : (
    <p aria-label={label} className="mt-2 flex items-center gap-2">
      {content}
    </p>
  );
}
