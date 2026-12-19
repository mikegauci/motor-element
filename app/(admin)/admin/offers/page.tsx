import { requireAdmin } from "@/lib/auth/admin";
import { AdminPage } from "@/components/admin/ui/AdminPage";
import { offerCatalog } from "@/lib/offers/server";
import { getOfferSettings } from "@/lib/offers/settingsServer";
import { upsellCandidates } from "@/lib/shop/upsellCatalog";
import { OffersManager } from "./OffersManager";

export const metadata = { title: "Offers | Admin" };

export default async function OffersPage() {
  await requireAdmin();
  const [settings, postPurchaseProducts, cartCatalog] = await Promise.all([
    getOfferSettings(),
    offerCatalog(),
    upsellCandidates(),
  ]);
  return (
    <AdminPage
      title="Offers"
      description="Edit discounts, eligible products and copy, and preview changes before saving. Saved changes go live without a deploy. Post-purchase offers keep the discount, shipping and expiry they were issued with."
    >
      <OffersManager
        initial={settings}
        postPurchaseProducts={postPurchaseProducts}
        cartCatalog={cartCatalog}
      />
    </AdminPage>
  );
}
