import type { VisitorAnalytics } from "@/lib/analytics/visitors";

const WIDTH = 720;
const HEIGHT = 180;
const PAD_TOP = 10;

function shortDate(date: string) {
  return new Date(`${date}T00:00:00Z`).toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    timeZone: "UTC",
  });
}

export function VisitorsChart({ series }: { series: VisitorAnalytics["series"] }) {
  if (series.length === 0) {
    return (
      <div className="border border-dashed border-border px-6 py-12 text-center font-body text-sm text-muted">
        No visits recorded in this range.
      </div>
    );
  }
  const max = Math.max(...series.map((point) => point.visitors), 1);
  const plotHeight = HEIGHT - PAD_TOP;
  const slot = WIDTH / series.length;
  const barWidth = Math.max(1, Math.min(24, slot * 0.7));
  const labelEvery = Math.ceil(series.length / 6);
  const total = series.reduce((sum, point) => sum + point.visitors, 0);

  return (
    <figure>
      <svg
        viewBox={`0 0 ${WIDTH} ${HEIGHT}`}
        role="img"
        aria-label={`Visitors per day, ${total} visitor-days in total`}
        className="h-44 w-full"
        preserveAspectRatio="none"
      >
        <line x1={0} x2={WIDTH} y1={HEIGHT} y2={HEIGHT} className="stroke-border" strokeWidth={1} />
        {series.map((point, index) => {
          const height = (point.visitors / max) * plotHeight;
          return (
            <rect
              key={point.date}
              rx={Math.min(3, barWidth / 3)}
              x={index * slot + (slot - barWidth) / 2}
              y={HEIGHT - height}
              width={barWidth}
              height={height}
              className="fill-ignition"
            >
              <title>{`${shortDate(point.date)}: ${point.visitors} visitors, ${point.views} page views`}</title>
            </rect>
          );
        })}
      </svg>
      <div className="mt-2 flex justify-between font-body text-xs text-muted">
        {series
          .filter((_, index) => index % labelEvery === 0)
          .map((point) => (
            <span key={point.date}>{shortDate(point.date)}</span>
          ))}
      </div>
    </figure>
  );
}
