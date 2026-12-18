import { Stripe } from "@/lib/stripe/client";

// Only a confirmed cancellation allows a new Checkout session. Timeouts and
// processing payments stay locked to the original intent until reconciliation.
export async function confirmOfferCard(stripe: Stripe, intentId: string, orderId: string) {
  try {
    return await stripe.paymentIntents.confirm(
      intentId,
      { error_on_requires_action: true },
      { idempotencyKey: "offer-confirm-" + orderId },
    );
  } catch (error) {
    if (!(error instanceof Stripe.errors.StripeCardError)) throw error;
    const cancelled = await stripe.paymentIntents.cancel(intentId);
    if (cancelled.status !== "canceled") throw error;
    return null;
  }
}
