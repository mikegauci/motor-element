import type { FunnelStep } from "@/lib/analytics/visitors";

function percent(count: number, base: number | null) {
  if (base == null) return null;
  if (base === 0) return "—";
  return `${((count / base) * 100).toFixed(1)}%`;
}

export function Funnel({ steps }: { steps: FunnelStep[] }) {
  const top = Math.max(steps[0]?.count ?? 0, 1);
  if ((steps[0]?.count ?? 0) === 0) {
    return <p className="font-body text-sm text-muted">No product views recorded in this range.</p>;
  }
  return (
    <ol className="flex flex-col gap-3">
      {steps.map((step) => {
        const rate = percent(step.count, step.base);
        return (
          <li key={step.key} className={step.key === "generated" ? "pl-4" : undefined}>
            <div className="flex items-baseline justify-between gap-3 font-body text-sm">
              <span className="text-white">{step.label}</span>
              <span className="font-mono text-white">
                {step.count}
                {rate && (
                  <span className="ml-2 text-xs text-muted">
                    {rate} {step.baseLabel}
                  </span>
                )}
              </span>
            </div>
            <div className="mt-1.5 h-2 rounded bg-white/5">
              <div
                className={`h-2 rounded ${step.key === "generated" ? "bg-white/30" : "bg-ignition"}`}
                style={{ width: `${(step.count / top) * 100}%` }}
              />
            </div>
          </li>
        );
      })}
    </ol>
  );
}
