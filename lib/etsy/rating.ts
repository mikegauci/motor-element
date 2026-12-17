import { unstable_cache } from "next/cache";
import { etsyFetch, etsyShopId } from "./public";

interface EtsyShop {
  shop_name: string;
  review_average: number | null;
  review_count: number | null;
}

// Imported reviews are curated. Use Etsy's own figures for the shop rating.
const fetchRating = unstable_cache(
  async () => {
    const id = await etsyShopId();
    const { shop_name, review_average: average, review_count: count } =
      await etsyFetch<EtsyShop>(`/shops/${id}`, {}, AbortSignal.timeout(3000));
    if (shop_name !== "MotorElement") return null;
    if (average === null || !Number.isFinite(average) || average < 1 || average > 5) return null;
    if (count === null || !Number.isSafeInteger(count) || count < 1) return null;
    return { average, count };
  },
  ["motor-element-etsy-rating"],
  { revalidate: 3600 }
);

export async function getEtsyRating() {
  try {
    return await fetchRating();
  } catch {
    return null;
  }
}
