import { button, footerLink, image, paragraph, renderLayout, siteUrl } from "@/lib/email/layout";
import { sendMarketingEmail } from "@/lib/marketing/sendMarketingEmail";
import { isMarketingSuppressed } from "@/lib/marketing/suppression";
import { hasUnsubscribeSecret, unsubscribePageUrl } from "@/lib/marketing/unsubscribeToken";
import { addOrderEvent } from "@/lib/supabase/queries/orders";
import type { Order } from "@/types/order";
import { activeOffer, choices, offerToken } from "./server";
import { getOfferSettings } from "./settingsServer";
import { fillCopy, type OfferSettings } from "./settings";
import type { OfferTerms } from "./rules";

type ArtworkEmailCopy = Pick<OfferSettings["artwork"], "heading" | "description" | "emailButtonText">;

const sentenceCase = (value: string) =>
  value === value.toUpperCase() ? value.charAt(0) + value.slice(1).toLowerCase() : value;

export function artworkEmail(
  name: string,
  token: string,
  unsubscribe: string,
  expires: number,
  terms: OfferTerms,
  offer: ArtworkEmailCopy,
) {
  const url = siteUrl() + "/offers?token=" + token;
  const preview = siteUrl() + "/api/offers/artwork?token=" + token;
  const heading = sentenceCase(offer.heading);
  const intro = (name ? name + ", your" : "Your") + " designer illustration is ready for print.";
  const copy =
    fillCopy(offer.description, terms) +
    " Offer ends " +
    new Date(expires).toUTCString() +
    (terms.freeShipping ? ". Free standard shipping." : ". Standard shipping applies.");
  return {
    subject: "Your Motor Element artwork is ready · " + terms.percent + "% off a matching item",
    html: renderLayout({
      eyebrow: "Motor Element",
      heading,
      preheader: copy,
      bodyHtml:
        paragraph(intro) +
        image(preview, "Your finished car illustration") +
        paragraph(copy) +
        button(offer.emailButtonText, url),
      footerHtml: footerLink("Unsubscribe from offers", unsubscribe),
    }),
    text: [heading, intro, copy, url, "Unsubscribe from offers", unsubscribe].join("\n\n"),
  };
}

export async function sendArtworkOffer(order: Order) {
  try {
    if (!order.marketingOptIn || !order.customerEmail || !hasUnsubscribeSecret()) return;
    const offer = await activeOffer(order, "artwork");
    if (!offer || !(await choices(offer)).length || (await isMarketingSuppressed(order.customerEmail)))
      return;
    const settings = await getOfferSettings();
    const message = artworkEmail(
      order.shippingAddress?.name?.split(" ")[0] ?? "",
      offerToken(order.id, "artwork"),
      unsubscribePageUrl(order.customerEmail),
      offer.source.expires,
      offer.source.terms,
      settings.artwork,
    );
    const result = await sendMarketingEmail({
      ...message,
      to: order.customerEmail,
      idempotencyKey: "artwork-offer/" + order.id,
    });
    await addOrderEvent({
      orderId: order.id,
      type: result.error ? "artwork_offer_failed" : "artwork_offer_sent",
      message: result.error ?? "Sent " + offer.source.terms.expiryHours + "-hour artwork offer",
    });
  } catch {
    console.error("[artwork-offer] Email failed", order.id);
  }
}
