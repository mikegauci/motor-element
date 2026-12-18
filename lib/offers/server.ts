import { createHmac, timingSafeEqual } from "node:crypto";
import { getOrderById } from "@/lib/supabase/queries/orders";
import { requireServiceClient } from "@/lib/supabase/storage";
import { getStorefrontProductsByIds, getActiveProducts } from "@/lib/supabase/queries/products";
import { getDropProductIds } from "@/lib/supabase/queries/drops";
import { getStorefrontVariants, isPurchasable } from "@/lib/supabase/queries/catalog";
import { storedDownloadObject } from "@/lib/downloads/privateDownloads";
import { createClient } from "@/lib/supabase/server";
import { getStripe } from "@/lib/stripe/client";
import { recommendations, offerSource, issueTerms, type IssuedOfferTerms, type Stage } from "./rules";
import { getOfferSettings } from "./settingsServer";
import type { Order } from "@/types/order";

export function offerToken(id: string, stage: Stage) {
  const key = process.env.STRIPE_WEBHOOK_SECRET;
  if (!key) throw new Error("Stripe webhook secret missing");
  const payload = id + "." + stage;
  return (
    payload +
    "." +
    createHmac("sha256", key)
      .update("offer:v1:" + payload)
      .digest("hex")
  );
}

export async function resolveOffer(token: string) {
  if (token.length > 150) return null;
  const [id, stage] = token.split(".");
  if (!/^[a-f0-9-]{36}$/.test(id) || (stage !== "confirmation" && stage !== "artwork")) return null;
  const expected = Buffer.from(offerToken(id, stage));
  if (expected.length !== Buffer.byteLength(token) || !timingSafeEqual(expected, Buffer.from(token)))
    return null;
  const { data: order } = await getOrderById(id);
  return order && (await activeOffer(order, stage));
}

export async function activeOffer(order: Order, stage: Stage) {
  const source = offerSource(order, stage);
  const object = storedDownloadObject(source?.url);
  if (!source || object?.bucket !== "artwork" || !/^(designer|prints)\//.test(object.path)) return null;
  const { data, error } = await requireServiceClient()
    .from("orders")
    .select("id,status,stripe_session_id")
    .eq("offer_parent_id", order.id)
    .eq("offer_stage", stage)
    .not("status", "in", "(expired,cancelled)")
    .maybeSingle();
  if (error || (data && data.status !== "pending")) return null;
  return { order, stage, source, object, pending: data };
}

export async function offerCatalog() {
  const [{ data: products }, { data: drops }] = await Promise.all([
    getActiveProducts(),
    getDropProductIds(),
  ]);
  if (!products || !drops) return [];
  return Promise.all(
    products
      .filter((p) => !drops.has(p.id) && p.visibility === "public")
      .map(async (p) => {
        const { data } = await getStorefrontVariants(p.id);
        return {
          id: p.id,
          name: p.name,
          type: p.type,
          slug: p.slug,
          variants: (data ?? [])
            .filter(isPurchasable)
            .map((v) => ({ size: v.size, color: v.color ?? "", price: v.price })),
        };
      }),
  );
}

export type ActiveOffer = NonNullable<Awaited<ReturnType<typeof activeOffer>>>;

export async function choices({ order, source, stage }: ActiveOffer) {
  const [products, { data: purchased }, settings] = await Promise.all([
    offerCatalog(),
    getStorefrontProductsByIds((order.items ?? []).map((i) => i.productId)),
    getOfferSettings(),
  ]);
  const type = purchased?.find((p) => p.id === source.item.productId)?.type;
  if (!type || !purchased) return [];
  return recommendations(
    products,
    purchased.map((p) => p.type),
    type,
    order.shippingAddress!.country,
    settings[stage].productIds,
  );
}

export async function issueOfferTerms(order: Order, stage: Stage) {
  if (order.offerParentId || order.offerTerms?.[stage]) return;
  const settings = await getOfferSettings();
  const terms = issueTerms(order.offerTerms, stage, settings[stage]);
  if (order.offerTerms && terms === order.offerTerms) return;
  const { error } = await requireServiceClient()
    .from("orders")
    .update({ offer_terms: terms })
    .eq("id", order.id);
  if (error) throw new Error(error.message);
  order.offerTerms = terms as IssuedOfferTerms;
}

export async function verifiedBuyer() {
  const {
    data: { user },
  } = await (await createClient()).auth.getUser();
  return user?.email_confirmed_at && user.email
    ? { id: user.id, email: user.email.toLowerCase() }
    : null;
}

export async function savedCard(order: Order) {
  const buyer = await verifiedBuyer();
  if (!buyer || buyer.email !== order.customerEmail || !order.stripePaymentId) return null;
  const pi = await getStripe().paymentIntents.retrieve(order.stripePaymentId, {
    expand: ["payment_method"],
  });
  const method = pi.payment_method;
  if (
    pi.metadata.offerBuyer !== buyer.id ||
    pi.status !== "succeeded" ||
    typeof pi.customer !== "string" ||
    !method ||
    typeof method === "string" ||
    method.customer !== pi.customer ||
    method.allow_redisplay !== "always" ||
    method.type !== "card" ||
    !method.card
  )
    return null;
  return { customer: pi.customer, method: method.id, last4: method.card.last4 };
}
