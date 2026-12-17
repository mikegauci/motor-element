# Motor Element — Pending Plan

Written 2026-12-14, after PRs 1–26 and the express shipping PR (#38) were merged. This plan lists everything still open. `docs/production-plan.md` stays as the record of the original roadmap.

## Current state

| Area | State |
|---|---|
| Stripe | Test keys. The test webhook points at motorelement.vercel.app. |
| Printify | `PRINTIFY_DRY_RUN=false` on Vercel Production since 2026-12-13. Paid orders create **on-hold** Printify orders that you approve by hand. Preview and Development are still dry run. |
| Shipping | $5.99 standard worldwide. $12.99 express (3–6 business days), US only, t-shirt-only carts. |
| Domain | Site is on motorelement.vercel.app. motorelement.com still points at Shopify. |
| Etsy import | Merged (PR 28), inactive until the Etsy API keys are set. |

---

## PR A — Small bug fixes (before go-live)

1. [x] **Opening `/checkout` directly sends you to `/cart`.** The page redirects before the cart has loaded from storage. Wait for the cart to hydrate before deciding the cart is empty.
2. [x] **Staff sign-in from `/login` without `?next=` stalls on "Signing in…".** Found in PR 26. Reproduce, then send staff to `/admin` (and customers to `/account`) when there is no `next`.
3. [ ] **`npm run lint` fails inside nested worktrees** (ESLint plugin conflict with the parent repo's `.eslintrc.json`). Optional: add `root: true` to `.eslintrc.json`.

Done when: both flows work in the browser and the smoke test passes.

---

## PR B — Go-live (PR 27 from the original plan)

### Before switching
- [ ] Export the Shopify store as an archive. List the important old URLs for 301 redirects. (Shopify redirect map is in `next.config.mjs`; extra URLs from the export still to add.)
- [ ] Decide what happens to test-mode orders and on-hold Printify test orders (cancel them in Printify).
- [ ] Supabase: turn on backups (PITR or daily) and check the restore steps.
- [ ] Set the admin role for every staff account.
- [x] knip / lint cleanup. knip reports no issues. Its `types/supabase.ts` ignore covers the generated `Tables` helpers.
- [x] Update `CLAUDE.md`.
- [x] Canonical, sitemap, robots and OG URLs use `siteUrl()` (`SITE_URL`, then `NEXT_PUBLIC_SITE_URL`).
- [x] Em dashes removed from page titles and metadata.
- [x] 301 redirects for the old Shopify URL patterns in `next.config.mjs`.

### Switch
- [ ] Stripe **live** keys on Vercel Production. Create the live webhook endpoint and set its `STRIPE_WEBHOOK_SECRET`.
- [ ] Remove or repoint the Stripe **test** webhook, so test checkouts stop creating Printify orders.
- [ ] Printify webhooks pointing at `/api/webhooks/printify` (set `PRINTIFY_WEBHOOK_SECRET`).
- [x] Resend: motorelement.com sending domain verified (`EMAIL_FROM` should be `orders@motorelement.com`).
- [ ] Set `CRON_SECRET` and `MARKETING_UNSUBSCRIBE_SECRET` everywhere they are missing (they are missing from the local `.env`).
- [ ] Point motorelement.com at Vercel. Set `SITE_URL` / `NEXT_PUBLIC_SITE_URL` to `https://motorelement.com`.

### After switching
- [ ] Check PostHog errors and Vercel logs for the first days.

### Go-live runbook

1. Before the switch: archives taken, backups on, staff roles set, test orders cancelled in Printify.
2. Stripe: create the live webhook at `https://motorelement.com/api/webhooks/stripe` with the events listed in `CLAUDE.md` (Live mode). Set live `STRIPE_SECRET_KEY` and `STRIPE_WEBHOOK_SECRET` on Vercel **Production only**. Delete the test webhook that points at production. Preview and Development keep test keys.
3. Printify: point the webhook at `/api/webhooks/printify` and set `PRINTIFY_WEBHOOK_SECRET`.
4. Secrets: set `CRON_SECRET` and `MARKETING_UNSUBSCRIBE_SECRET` (32+ chars) wherever missing.
5. Domain: add `motorelement.com` and `www.motorelement.com` to the Vercel project. Change DNS at the registrar to the records Vercel shows. Set `SITE_URL` and `NEXT_PUBLIC_SITE_URL` to `https://motorelement.com` on Production, then redeploy.
6. Check: `curl -I https://motorelement.com` (certificate and 200), `curl -I https://motorelement.com/pages/contact-us` (301 to `/contact`), and `curl -I https://motorelement.com/products/<old-handle>` (301).
7. Watch: PostHog errors and Vercel runtime logs for the first days.

Rollback: point DNS back to Shopify and remove the domain from Vercel. Set the Stripe test webhook back only if you need it again.

---

## PR C — Etsy order import (activate PR 28)

- [x] Create the Etsy app and get approval.
- [x] Set `ETSY_API_KEY` and `ETSY_SHARED_SECRET` on Vercel.
- [x] Connect the shop in admin and run a first import. (Review import works.)

---

## Watch items (no code needed now)

- **Printify express is not confirmed for the shop.** Our tee (blueprint 6, Monster Digital) supports express to the US in the catalog, but the shop quote only returned standard. When the first express order comes in, check that the Printify order is on express. If Printify rejects it, the order is created as standard and you get an admin alert to switch it by hand.
- **Until go-live, every Stripe test checkout on the live site creates an on-hold Printify order.** Cancel those in Printify. `npm run test:smoke` does the same, because the Stripe test webhook also fires to production.

---

## Open questions (decide before building)

| Question | Options | Current state |
|---|---|---|
| When to ask for an email for "generated but not bought" follow-ups | A gate before generating, or optional after the first result | Not decided |
| Poster / canvas upsells | Which Printify blueprints and providers, and the bundle discount % | Upsell bundle (PR 20) has hoodie/mug/tee at 15% off. Poster/canvas have no product. |
| Customer's Corner name display | First name + city, or anonymous | On hold |
| Designer add-on prices | Keep or change | Source files $9.99, Priority Rush $5.00 (`lib/shop/designerAddons.ts`) |

---

## Parked features

Affiliate program, creator storefronts ("Add your own store"), Owners' rides community, AI chat.

---

## Suggested order

1. PR A (bug fixes)
2. Answer the open questions you want in v1
3. PR B (go-live)
4. PR C (Etsy) whenever the Etsy app is approved
5. Poster/canvas upsell and the other open-question features
6. Parked features
