import { requireAdmin } from "@/lib/auth/admin";
import Link from "next/link";
import { AdminError, AdminPage } from "@/components/admin/ui/AdminPage";
import { FooterEditor } from "@/components/admin/content/FooterEditor";
import { buttonClass } from "@/components/admin/ui/classes";
import { getAdminContent } from "@/lib/supabase/queries/content";

export const metadata = { title: "Footer content | Admin" };

export default async function FooterContentPage() {
  await requireAdmin();
  const { data, error } = await getAdminContent("footer");

  return (
    <AdminPage
      title="Footer"
      description="Edit the footer description, copyright line and slogan shown across the site."
      actions={
        <Link href="/" target="_blank" className={buttonClass.secondary}>
          View homepage
        </Link>
      }
    >
      {error || !data ? <AdminError message={error ?? "Could not load footer content."} /> : <FooterEditor initial={data.data} />}
    </AdminPage>
  );
}
