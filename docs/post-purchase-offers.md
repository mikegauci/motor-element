# Post-purchase offers

Open **Admin → Offers** at `/admin/offers`. Each offer (cart bundle, branded tee, post-checkout, artwork ready) has its own on/off switch, discount, eligible products in recommendation order, and heading, description and button copy. Post-purchase offers also set expiry and free or paid standard shipping. The live preview uses unsaved changes, sample artwork and current catalogue prices; its buttons simulate payment and the email preview has inactive links. Saving writes the single row in `offer_settings` and revalidates the storefront, so no deploy is needed.

Until an admin saves for the first time, the code defaults apply (15% bundle, 25% branded tee, 15% post-checkout, 20% artwork ready, 48 hours, paid shipping, automatic product order).

Post-purchase terms (discount, shipping, expiry) are written to `orders.offer_terms` when they are issued: the post-checkout terms when checkout starts, the artwork terms when designer artwork is approved and submitted. Later changes and switching an offer off only affect offers issued afterwards. Orders created before this change use the original 15%/20%, 48-hour, paid-shipping terms. Cart offers have no locked terms: carts show and checkout charges the saved settings, and a switched-off cart offer charges full price.

## Before launch

1. Verify migrations `20261218151522_post_purchase_offers.sql` and `20261219100000_offer_settings.sql` before deploying. It has been applied to the Motor Element Supabase project.
2. The Stripe test endpoint at `https://motorelement.vercel.app/api/webhooks/stripe` is enabled for `payment_intent.succeeded`, the four Checkout events and refunds. Verify the same subscriptions in live mode before launch.
3. Check `SITE_URL`, Stripe keys, `STRIPE_WEBHOOK_SECRET`, Resend and `MARKETING_UNSUBSCRIBE_SECRET` in the target environment. Rotating the webhook secret invalidates outstanding offer URLs. Keep signed URLs out of logs.
4. Run `node_modules/.bin/jiti scripts/check-post-purchase.ts`. Then test with Stripe test mode, a test database and controlled email recipients. Use Printify dry run for checkout tests. Artwork email delivery only runs after successful submission, so test that path with an isolated provider or mock.

## Acceptance checks

- Buy an eligible custom item. Check that the confirmation offers two available product types when possible, excludes purchased types and uses the car side of two-sided artwork. Review the print file against the mockup before releasing physical orders.
- A guest should see Stripe Checkout with email prefilled and shipping address collection. Return from checkout and resume the pending session. Expiration releases the offer. A successful purchase must create one linked order, with no further offers.
- Sign in with a verified email before the original checkout and opt into saving a card in Stripe. The offer should show the last four digits, destination and total. Test a decline and authentication challenge, retry the webhook and confirm there is only one payment and one fulfilment. If confirmation times out, reconcile the intent in Stripe before releasing the pending order.
- Approve designer artwork. Only eligible opted-in, unsuppressed customers receive the promotional email. Verify expiry 48 hours after approval, unsubscribe links, and rejection of altered tokens.
- For a mixed order waiting for designer artwork, buy a matching item with the same standard shipping address and email. Release the original order and check that one Printify submission includes both sets of items. Check tracking on both orders. Review shared shipments together before cancelling or refunding in Printify and Stripe. Orders already submitted, express orders and differing destinations ship separately.

## Pricing and reporting

One add-on per stage. The window runs from payment for the post-checkout offer and from approval for the designer offer. Unless the offer has free shipping, the customer pays standard shipping on the linked order even when fulfilment can be combined. Prices are calculated on the server and cannot stack with codes. Rounding follows the cart bundle calculation.

Compare `offer_view`, `offer_selected`, `offer_dismissed` and `purchase` events by stage. Client analytics depend on consent and return visits. Use paid orders with `offer_parent_id` and `offer_stage` for reconciliation. Deduct refunds, provider production and shipping costs when evaluating profit.
