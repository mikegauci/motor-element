import { artworkEmail } from "@/lib/offers/email";
import { requireAdmin } from "@/lib/auth/admin";
import { AdminPage } from "@/components/admin/ui/AdminPage";
import { offerCatalog } from "@/lib/offers/server";
import { OfferPreview } from "./OfferPreview";

export default async function PreviewPage() {
  await requireAdmin();
  const products = await offerCatalog();
  const expires = Date.now() + 48 * 3600000;
  const email = artworkEmail("Alex", "preview", "#", expires)
    .html.replace(/src="[^"]+artwork\?token=preview"/g, 'src="/images/gallery/builds/nsx-after.jpg"')
    .replace(/href="[^"]+"/g, 'href="#"');
  return (
    <AdminPage
      title="Post-purchase offers"
      description="Customer preview with sample artwork and current catalogue prices. No payments, orders or emails are created."
    >
      <OfferPreview products={products} expires={expires} />
      <details className="mx-auto mt-6 max-w-2xl border border-border">
        <summary className="cursor-pointer p-4 text-white">Preview artwork-ready email</summary>
        <iframe
          sandbox=""
          srcDoc={email}
          title="Artwork-ready email"
          className="h-[850px] w-full border-none"
        />
      </details>
    </AdminPage>
  );
}
