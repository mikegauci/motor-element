import { NextResponse } from "next/server";
import { upsellCandidates } from "@/lib/shop/upsellCatalog";
import { applyCartOffers } from "@/lib/shop/upsells";
import { getOfferSettings } from "@/lib/offers/settingsServer";
import { cartOfferSettings } from "@/lib/offers/settings";

export const revalidate = 300;

export async function GET() {
  const [catalog, settings] = await Promise.all([upsellCandidates(), getOfferSettings()]);
  return NextResponse.json(applyCartOffers(catalog, cartOfferSettings(settings)), {
    headers: { "Cache-Control": "private, max-age=300" },
  });
}
