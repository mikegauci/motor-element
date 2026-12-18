import type { ReactNode } from "react";
import { requireAdmin } from "@/lib/auth/admin";
import type { SearchParams } from "@/lib/admin/list";
import { parseMetricsRange } from "@/lib/supabase/queries/metrics";
import { getVisitorAnalytics, siteHost } from "@/lib/analytics/visitors";
import { AdminPage } from "@/components/admin/ui/AdminPage";
import { Section } from "@/components/admin/ui/Detail";
import { labelClass } from "@/components/admin/ui/classes";
import { RangePicker } from "@/components/admin/dashboard/RangePicker";
import { LiveVisitors } from "@/components/admin/analytics/LiveVisitors";
import { BarList } from "@/components/admin/analytics/BarList";
import { VisitorsChart } from "@/components/admin/analytics/VisitorsChart";
import { Funnel } from "@/components/admin/analytics/Funnel";
import { AnalyticsNotice } from "@/components/admin/analytics/AnalyticsNotice";

export const dynamic = "force-dynamic";

function Stat({ label, value, note }: { label: string; value: string; note?: string }) {
  return (
    <div className="h-full border border-border bg-obsidian p-4 sm:p-5">
      <p className={labelClass}>{label}</p>
      <p className="me-stat mt-2 font-heading text-white">{value}</p>
      {note && <p className="mt-1 font-body text-xs text-muted">{note}</p>}
    </div>
  );
}

function Pair({ children }: { children: ReactNode }) {
  return <div className="grid grid-cols-1 gap-5 xl:grid-cols-2 [&>*]:min-w-0">{children}</div>;
}

function Group({ title, children }: { title: string; children: ReactNode }) {
  return (
    <div>
      <p className={`mb-2 ${labelClass}`}>{title}</p>
      {children}
    </div>
  );
}

export default async function AdminAnalyticsPage({ searchParams: pendingSearchParams }: { searchParams: Promise<SearchParams> }) {
  const searchParams = await pendingSearchParams;
  await requireAdmin();
  const range = parseMetricsRange(searchParams);
  const result = await getVisitorAnalytics(range);
  const host = siteHost();

  return (
    <AdminPage
      title="Analytics"
      description={`Storefront visitors on ${host || "this site"} · ${range.label}`}
    >
      <div className="flex flex-col gap-5">
        <Section title="Right now">
          <LiveVisitors variant="full" />
        </Section>

        <RangePicker
          basePath="/admin/analytics"
          active={range.preset}
          from={range.preset === "custom" ? range.from : null}
          to={range.preset === "custom" ? range.to : null}
        />

        {result.status !== "ok" ? (
          <AnalyticsNotice result={result} />
        ) : (
          <>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-3 sm:gap-4">
              <Stat label="Visitors" value={result.data.totals.visitors.toLocaleString()} note="Unique browsers" />
              <Stat label="Visits" value={result.data.totals.sessions.toLocaleString()} />
              <Stat label="Page views" value={result.data.totals.views.toLocaleString()} />
            </div>

            <Section title="Visitors per day">
              <VisitorsChart series={result.data.series} />
            </Section>

            <Pair>
              <Section title="Purchase funnel" description="Visitors who reached each step in this range, in order.">
                <Funnel steps={result.data.funnel} />
              </Section>
              <Section title="Traffic sources" description="Where each visit came from.">
                <BarList rows={result.data.referrers} unit="visits" />
              </Section>
            </Pair>

            <Pair>
              <Section title="Top pages">
                <BarList rows={result.data.pages} showViews />
              </Section>
              <Section title="Entry pages" description="First page of each visit.">
                <BarList rows={result.data.entryPages} unit="visits" />
              </Section>
            </Pair>

            <Pair>
              <Section title="Location">
                <div className="grid gap-5 lg:grid-cols-2 [&>*]:min-w-0">
                  <Group title="Countries">
                    <BarList rows={result.data.countries} />
                  </Group>
                  <Group title="Cities">
                    <BarList rows={result.data.cities} />
                  </Group>
                </div>
              </Section>
              <Section title="Technology">
                <div className="grid gap-5 lg:grid-cols-3 [&>*]:min-w-0">
                  <Group title="Devices">
                    <BarList rows={result.data.devices} />
                  </Group>
                  <Group title="Browsers">
                    <BarList rows={result.data.browsers} />
                  </Group>
                  <Group title="Operating systems">
                    <BarList rows={result.data.systems} />
                  </Group>
                </div>
              </Section>
            </Pair>

            <p className="font-body text-xs text-muted">
              Visitors who don&apos;t accept cookies are counted without being remembered, so each of their
              visits counts as a new visitor. Browsers with tracker blocking may not be counted at all.
            </p>
          </>
        )}
      </div>
    </AdminPage>
  );
}
