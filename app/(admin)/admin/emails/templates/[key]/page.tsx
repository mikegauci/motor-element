import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { requireAdmin } from "@/lib/auth/admin";
import { findEmailPreview } from "@/lib/email/templates/previews";
import { AdminPage } from "@/components/admin/ui/AdminPage";
import { Panel, Row } from "@/components/admin/ui/Detail";
import { buttonClass } from "@/components/admin/ui/classes";

export const metadata = { title: "Email template | Admin" };
export const dynamic = "force-dynamic";

export default async function AdminEmailTemplatePage({ params: pendingParams }: { params: Promise<{ key: string }> }) {
  const params = await pendingParams;
  await requireAdmin();
  const preview = findEmailPreview(params.key);
  if (!preview) notFound();
  const email = preview.render();

  return (
    <AdminPage
      title={preview.label}
      description={preview.trigger}
      actions={
        <Link href="/admin/emails" className={buttonClass.secondary}>
          <ArrowLeft className="h-4 w-4" aria-hidden />
          All emails
        </Link>
      }
    >
      <div className="grid gap-6 lg:grid-cols-[2fr_1fr]">
        <iframe
          title={`${preview.label} preview`}
          srcDoc={email.html}
          sandbox="allow-same-origin"
          className="h-[80vh] w-full border border-border bg-white"
        />
        <div className="flex flex-col gap-4">
          <Panel title="Details">
            <Row label="Subject">{email.subject}</Row>
            <Row label="Sample code">SAMPLE-CODE</Row>
          </Panel>
          <Panel title="Plain-text version">
            <pre className="whitespace-pre-wrap break-words font-mono text-xs text-muted">{email.text}</pre>
          </Panel>
        </div>
      </div>
    </AdminPage>
  );
}
