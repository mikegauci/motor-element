import type { Order } from "@/types/order";
import type { UpsellProduct } from "@/types/upsell";
import { wallArtBlockedCountries } from "@/lib/shop/wallArt";

export type Stage = NonNullable<Order["offerStage"]>;
export const discount = { confirmation: 15, artwork: 20 };
export const offerPrice = (price: number, stage: Stage) =>
  price - Math.round((price * discount[stage]) / 100);
const priority: Record<string, string[]> = {
  "t-shirt": ["mug", "poster"],
  hoodie: ["t-shirt", "mug"],
  poster: ["mug", "t-shirt"],
  canvas: ["t-shirt", "mug"],
  mug: ["poster", "t-shirt"],
};

export function recommendations(
  products: UpsellProduct[],
  purchased: string[],
  source: string,
  country: string,
) {
  const types = new Set([...(priority[source] ?? []), ...Object.keys(priority)]);
  return Array.from(types)
    .flatMap((type) => {
      if (purchased.includes(type) || wallArtBlockedCountries([type]).includes(country)) return [];
      const product = products.find((p) => p.type === type && p.variants.length);
      return product ? [product] : [];
    })
    .slice(0, 2);
}

export function offerSource(order: Order, stage: Stage, now = Date.now()) {
  if (
    order.channel !== "web" ||
    order.offerParentId ||
    !order.paidAt ||
    order.amountRefunded ||
    !order.customerEmail ||
    !order.shippingAddress ||
    !["paid", "awaiting_artwork", "in_production", "shipped", "delivered"].includes(order.status)
  )
    return null;
  if (stage === "artwork" && order.status === "awaiting_artwork") return null;
  const items = (order.items ?? []).filter(
    (i) => !i.customization?.lineKind && !i.customization?.dropBackgroundUrl,
  );
  items.sort((a, b) => a.id.localeCompare(b.id));
  for (const item of items) {
    const designer = item.illustrationMode === "designer";
    if (designer !== (stage === "artwork")) continue;
    const start = designer ? item.artworkApprovedAt : order.paidAt;
    if (!start) continue;
    const expires = Date.parse(start) + 48 * 3600000;
    const url =
      item.customization?.artworkSide === "back" || item.customization?.oppositeSide === "front"
        ? (item.backArtworkUrl ?? item.frontArtworkUrl)
        : (item.frontArtworkUrl ?? item.backArtworkUrl);
    if (url && expires > now) return { item, url, expires };
  }
  return null;
}
