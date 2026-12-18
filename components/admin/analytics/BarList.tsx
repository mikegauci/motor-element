import type { CountRow } from "@/lib/analytics/visitors";

export function BarList({
  rows,
  empty = "No data yet.",
  unit = "visitors",
  showViews = false,
}: {
  rows: CountRow[];
  empty?: string;
  unit?: string;
  showViews?: boolean;
}) {
  if (rows.length === 0) return <p className="font-body text-sm text-muted">{empty}</p>;
  const max = Math.max(...rows.map((row) => row.count), 1);
  return (
    <ul className="flex flex-col gap-1.5" aria-label={`Ranked by ${unit}`}>
      {rows.map((row) => (
        <li key={row.label} className="relative flex items-center gap-3 px-2 py-1.5 font-body text-sm">
          <span
            aria-hidden
            className="absolute inset-y-0 left-0 rounded bg-ignition/15"
            style={{ width: `${(row.count / max) * 100}%` }}
          />
          <span className="relative min-w-0 flex-1 truncate text-white" title={row.label}>
            {row.label}
          </span>
          {showViews && row.views != null && (
            <span className="relative font-mono text-xs text-muted">{row.views} views</span>
          )}
          <span className="relative font-mono text-white">{row.count}</span>
        </li>
      ))}
    </ul>
  );
}
