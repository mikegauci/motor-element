import type { AnalyticsResult } from "@/lib/analytics/visitors";

export function AnalyticsNotice({ result }: { result: Exclude<AnalyticsResult<unknown>, { status: "ok" }> }) {
  if (result.status === "not_configured") {
    return (
      <div className="border border-dashed border-border p-5 font-body text-sm text-muted">
        <p className="text-white">Visitor analytics needs a PostHog personal API key.</p>
        <p className="mt-2">
          In PostHog, create a personal API key with <span className="font-mono">Query: Read</span> access
          for this project. Then set <span className="font-mono">POSTHOG_PERSONAL_API_KEY</span> and{" "}
          <span className="font-mono">POSTHOG_PROJECT_ID</span> in Vercel and redeploy.
        </p>
      </div>
    );
  }
  return (
    <div className="border border-redline/40 bg-redline/10 p-4 font-body text-sm text-white">
      Could not load visitor analytics from PostHog. {result.message}
    </div>
  );
}
