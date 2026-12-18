# Post-purchase offers

Open **Admin → Dashboard → Preview offers** at `/admin/offers`. Sample artwork is local. Prices and options come from the public catalogue. Preview buttons simulate payment and the email preview has inactive links.

## Before launch

1. Verify migration `20261218151522_post_purchase_offers.sql` before deploying. It has been applied to the Motor Element Supabase project.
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

One add-on per stage, with a 48-hour window from payment for the 15% confirmation offer and from approval for the 20% designer offer. The customer pays standard shipping on the linked order even when fulfilment can be combined. Prices are calculated on the server and cannot stack with codes. Rounding follows the cart bundle calculation.

Compare `offer_view`, `offer_selected`, `offer_dismissed` and `purchase` events by stage. Client analytics depend on consent and return visits. Use paid orders with `offer_parent_id` and `offer_stage` for reconciliation. Deduct refunds, provider production and shipping costs when evaluating profit.
