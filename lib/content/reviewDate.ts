export function reviewDateLabel(date: Date): string {
  return date.toLocaleDateString("en-US", { month: "short", year: "numeric", timeZone: "UTC" });
}

export function reviewDateInputValue(reviewedAt: string | null): string {
  return reviewedAt ? reviewedAt.slice(0, 10) : "";
}
