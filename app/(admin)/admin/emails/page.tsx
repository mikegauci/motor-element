import Link from "next/link";
import { requireAdmin } from "@/lib/auth/admin";
import { buildListHref, parseListParams, type SearchParams } from "@/lib/admin/list";
import {
  EMAIL_SORTABLE,
  EMAIL_STATUSES,
  EMAIL_TYPES,
  EMAIL_TYPE_LABELS,
  getEmailStats,
  listEmailLog,
  type EmailFilter,
} from "@/lib/supabase/queries/emails";
import { EMAIL_PREVIEWS } from "@/lib/email/templates/previews";
import { AdminError, AdminPage } from "@/components/admin/ui/AdminPage";
import { Section } from "@/components/admin/ui/Detail";
import { ListToolbar } from "@/components/admin/ui/ListToolbar";
import { Pagination } from "@/components/admin/ui/Pagination";
import { EmailLogTable } from "@/components/admin/emails/EmailLogTable";

export const metadata = { title: "Emails | Admin" };
export const dynamic = "force-dynamic";

const PATHNAME = "/admin/emails";

export default async function AdminEmailsPage({ searchParams: pendingSearchParams }: { searchParams: Promise<SearchParams> }) {
  const searchParams = await pendingSearchParams;
  await requireAdmin();
  const params = parseListParams<EmailFilter>(searchParams, {
    sortable: EMAIL_SORTABLE,
    defaultSort: { column: "created_at", ascending: false },
    filters: { type: EMAIL_TYPES, status: EMAIL_STATUSES },
  });
  const [{ data, error }, stats] = await Promise.all([listEmailLog(params), getEmailStats()]);

  return (
    <AdminPage
      title="Emails"
      description="Automated customer emails: the popup code, reminders, abandoned checkouts, saved designs, review requests and win-back."
    >
      <div className="flex flex-col gap-10">
        {stats.error && <AdminError message={stats.error} />}
        {stats.data && (
          <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
            {EMAIL_TYPES.map((type) => {
              const counts = stats.data![type];
              return (
                <Link
                  key={type}
                  href={buildListHref(PATHNAME, {}, { type })}
                  className={`border bg-obsidian p-4 transition-colors hover:border-ignition ${
                    params.filters.type === type ? "border-ignition" : "border-border"
                  }`}
                >
                  <p className="font-sub text-xs font-bold uppercase tracking-widest text-muted">
                    {EMAIL_TYPE_LABELS[type]}
                  </p>
                  <p className="mt-2 font-heading text-3xl text-white">{counts.sent}</p>
                  <p className="font-body text-xs text-muted">
                    sent · {counts.scheduled} scheduled · {counts.failed} failed · {counts.stopped} skipped or cancelled
                  </p>
                </Link>
              );
            })}
          </div>
        )}

        <section className="flex flex-col gap-4">
          <h2 className="font-heading text-2xl uppercase text-white">History</h2>
          <ListToolbar
            searchPlaceholder="Recipient email"
            filters={[
              {
                key: "type",
                label: "All emails",
                options: EMAIL_TYPES.map((type) => ({ value: type, label: EMAIL_TYPE_LABELS[type] })),
              },
              {
                key: "status",
                label: "Statuses",
                options: EMAIL_STATUSES.map((status) => ({ value: status, label: status })),
              },
            ]}
          />
          {error && <AdminError message={error} />}
          {data && (
            <>
              <EmailLogTable
                rows={data.rows}
                pathname={PATHNAME}
                searchParams={searchParams}
                sort={params.sort}
              />
              <Pagination
                page={params.page}
                pageSize={params.pageSize}
                total={data.total}
                pathname={PATHNAME}
                searchParams={searchParams}
              />
            </>
          )}
        </section>

        <Section
          title="Templates"
          description="What each email looks like, rendered with sample data. The wording lives in the code."
        >
          <ul className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
            {EMAIL_PREVIEWS.map((preview) => (
              <li key={preview.key}>
                <Link
                  href={`${PATHNAME}/templates/${preview.key}`}
                  className="flex h-full flex-col gap-1 border border-border p-4 transition-colors hover:border-ignition"
                >
                  <span className="text-white">{preview.label}</span>
                  <span className="font-body text-xs text-muted">{preview.trigger}</span>
                </Link>
              </li>
            ))}
          </ul>
        </Section>
      </div>
    </AdminPage>
  );
}
