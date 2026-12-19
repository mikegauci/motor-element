import { fulfillmentUrl } from "@/lib/downloads/artwork";
import { getFulfillmentPrintAreas } from "@/lib/supabase/queries/catalog";
import { orderRef } from "@/lib/orders/orderRef";
import type { Order, OrderItem, OrderShippingAddress } from "@/types/order";
import {
  PRINTIFY_SHIPPING_METHOD,
  createPrintifyOrder,
  getPrintifyProductBlueprint,
  type PrintifyAddress,
  type PrintifyLineItem,
} from "./helpers";
import { buildPrintAreas } from "./printAreas";
import { isPrintifyDryRun } from "./client";
import { captureServerError } from "@/lib/observability/server";
import { EXPRESS_SHIPPING_COUNTRY } from "@/lib/shop/shipping";
import { getProductsByIds } from "@/lib/supabase/queries/products";
import { isWallArt } from "@/lib/shop/wallArt";
import { buildWallArtPrintAreas } from "./wallArtPrintAreas";

type PrintifyOrderPayload = {
  externalId: string;
  label: string;
  lineItems: PrintifyLineItem[];
  address: PrintifyAddress;
  shippingMethod: number;
};

function isPrintableItem(item: OrderItem): boolean {
  return (
    (item.illustrationMode === "ai" || !!item.artworkApprovedAt) &&
    !!item.printifyProductId &&
    !!item.printifyVariantId &&
    !!(item.frontArtworkUrl || item.backArtworkUrl)
  );
}

function toPrintifyAddress(
  shipping: OrderShippingAddress,
  email: string
): PrintifyAddress {
  const [firstName, ...rest] = shipping.name.trim().split(/\s+/);
  return {
    first_name: firstName ?? "",
    last_name: rest.join(" "),
    email,
    ...(shipping.phone && { phone: shipping.phone }),
    country: shipping.country,
    region: shipping.state ?? "",
    address1: shipping.line1,
    address2: shipping.line2 ?? "",
    city: shipping.city,
    zip: shipping.postalCode,
  };
}

async function toWallArtLineItem(item: OrderItem): Promise<PrintifyLineItem> {
  const blueprint = await getPrintifyProductBlueprint(item.printifyProductId!);
  return {
    blueprint_id: blueprint.blueprintId,
    print_provider_id: blueprint.printProviderId,
    variant_id: item.printifyVariantId!,
    quantity: item.quantity,
    print_areas: await buildWallArtPrintAreas({
      blueprintId: blueprint.blueprintId,
      printProviderId: blueprint.printProviderId,
      variantId: item.printifyVariantId!,
      artworkUrl: (item.frontArtworkUrl ?? item.backArtworkUrl)!,
      color: item.color,
    }),
  };
}

async function toPrintifyLineItem(item: OrderItem): Promise<PrintifyLineItem> {
  const [{ data: placements, error }, blueprint] = await Promise.all([
    getFulfillmentPrintAreas(item.productId),
    getPrintifyProductBlueprint(item.printifyProductId!),
  ]);
  if (error) throw new Error(`Print areas unavailable: ${error}`);
  const primarySide: "front" | "back" = item.frontArtworkUrl ? "front" : "back";
  const secondarySide: "front" | "back" | null =
    primarySide === "front" && item.backArtworkUrl ? "back" : null;

  return {
    blueprint_id: blueprint.blueprintId,
    print_provider_id: blueprint.printProviderId,
    variant_id: item.printifyVariantId!,
    quantity: item.quantity,
    print_areas: buildPrintAreas({
      placements: placements ?? [],
      artworkUrl: (item.frontArtworkUrl ?? item.backArtworkUrl)!,
      artworkSide: primarySide,
      textArtworkUrl: secondarySide ? item.backArtworkUrl : null,
      textArtworkSide: secondarySide,
      color: item.color,
    }),
  };
}

async function buildPrintifyOrderPayload(
  order: Order
): Promise<PrintifyOrderPayload> {
  if (!order.shippingAddress) {
    throw new Error("Order has no shipping address");
  }
  if (!order.customerEmail) {
    throw new Error("Order has no customer email");
  }

  const items = await Promise.all((order.items ?? []).map(async item => ({
    ...item,
    frontArtworkUrl: await fulfillmentUrl(item.frontArtworkUrl),
    backArtworkUrl: await fulfillmentUrl(item.backArtworkUrl),
  })));
  const unprintable = items.filter((item) => !isPrintableItem(item));
  if (items.length === 0 || unprintable.length > 0) {
    throw new Error(
      `Order has ${unprintable.length} item(s) without print-ready artwork or Printify ids`
    );
  }

  const { data: products, error: productsError } = await getProductsByIds(
    Array.from(new Set(items.map((item) => item.productId)))
  );
  if (!products) throw new Error(`Products unavailable: ${productsError}`);
  const wallArtProductIds = new Set(
    products.filter((product) => isWallArt(product.type)).map((product) => product.id)
  );

  const express =
    order.shippingMethod === "express" &&
    order.shippingAddress.country === EXPRESS_SHIPPING_COUNTRY;

  return {
    externalId: order.id,
    label: orderRef(order),
    lineItems: await Promise.all(
      items.map((item) =>
        wallArtProductIds.has(item.productId) ? toWallArtLineItem(item) : toPrintifyLineItem(item)
      )
    ),
    address: toPrintifyAddress(order.shippingAddress, order.customerEmail),
    shippingMethod: express
      ? PRINTIFY_SHIPPING_METHOD.express
      : PRINTIFY_SHIPPING_METHOD.standard,
  };
}

async function createWithExpressFallback(
  payload: PrintifyOrderPayload
): Promise<{ printifyOrderId: string; payload: PrintifyOrderPayload; expressRejected: string | null }> {
  try {
    const printifyOrder = await createPrintifyOrder(payload);
    return { printifyOrderId: printifyOrder.id, payload, expressRejected: null };
  } catch (error) {
    if (payload.shippingMethod !== PRINTIFY_SHIPPING_METHOD.express) throw error;
    const standardPayload = { ...payload, shippingMethod: PRINTIFY_SHIPPING_METHOD.standard };
    const printifyOrder = await createPrintifyOrder(standardPayload);
    return {
      printifyOrderId: printifyOrder.id,
      payload: standardPayload,
      expressRejected: error instanceof Error ? error.message : String(error),
    };
  }
}

export async function submitOrder(order: Order): Promise<{
  printifyOrderId: string | null;
  payload: PrintifyOrderPayload;
  expressRejected: string | null;
}> {
  try {
    const payload = await buildPrintifyOrderPayload(order);
    if (isPrintifyDryRun()) {
      console.log("[printify] dry run, not submitting", order.id);
      return { printifyOrderId: null, payload, expressRejected: null };
    }
    return await createWithExpressFallback(payload);
  } catch (error) {
    await captureServerError(error, "printify_submit", {
      orderId: order.id,
      channel: order.channel ?? null,
    });
    throw error;
  }
}
