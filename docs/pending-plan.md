# Motor Element — Pending Plan

Written 2026-12-14, after PRs 1–26 and the express shipping PR (#38) were merged. This plan lists everything still open. `docs/production-plan.md` stays as the record of the original roadmap.

## Shopify migration decision — 2026-12-17

This supersedes the original no-migration decision in the production plan.

- [x] Verified the eight Shopify exports on 2026-12-17 in the private archive outside Git. All SHA-256 checks matched. ZIP integrity and CSV structure passed. Counts include 3,159 customers, 2,297 orders (5,510 rows), 2,640 transaction records, 799 product handles, two inventory rows for one tracked variant, 2,710 discount rows, 561 redirects and 289 Venture files.
- [x] Created an AES-256 disk image outside Git on 2026-12-17. Mounted read-only and compared all ten files byte for byte. Verified the image SHA-256. The local recovery password is separate from the image.
- [ ] Keep an off-device copy and store the recovery password separately in a password manager. The current copies share one Mac.
- [x] Rehearsed the private history schema and CRM merge in isolated PostgreSQL 17 with a simplified empty CRM. Repeating the merge yielded 3,141 profiles, 18 customers without email, 2,297 orders and 5,510 items. The 1,399 historical email opt-ins stayed separate from active marketing consent. Confirmed rollback and removed the temporary cluster.
- [x] Read-only Supabase comparison on 2026-12-17 found one existing CRM profile matching one Shopify email and consent flag, 3,140 additional CRM candidates, 18 Shopify profiles without email and no suppression rows. Recheck before import. Preserve existing consent and keep historical opt-ins inactive.
- [x] Reconciled the original 80 flagged orders in the private reconciliation report. Seven email-less orders had unique phone, full name and postcode candidates with matching order counts. Two also had payment differences. Keep these links historical only. For 69 of 75 payment differences, successful net transactions matched customer-level spending after subtracting tips. Preserve both raw order totals and actual net payments. This comparison does not reconstruct individual order edits.
- [ ] Keep the three partial payments and three orders marked refund owed out of automatic spending calculations pending review. Check any external settlements before acting. No charges or refunds were issued. Keep the two new private review files with the next encrypted backup.
- [x] Production import completed on 2026-12-17. All three source fingerprints matched database readback. The one-use import function was removed. All three private tables have RLS enabled and neither anon nor authenticated has schema usage.
- [ ] The schema was applied through the dashboard. Check migration history for 20261217190000 before the next database push and reconcile it with the local migration. Do not replay the load.

Run `python3 scripts/shopify-history.py "/path/to/verified/archive"` for local validation. Adding `--socket /absolute/private/socket/directory --port 54837` rehearses in an empty disposable local PostgreSQL cluster with role creation privileges. It rolls back the transaction.

Run `node scripts/shopify-compare.cjs "/path/to/verified/archive"` for a read-only comparison. Run `python3 scripts/shopify-reconcile.py "/path/to/verified/archive"` to repeat the reconciliation using the private Admin observations file.

- [x] Imported 3,159 Shopify profiles. Linked 3,141 to CRM (3,140 new, one existing), with 18 email-less profiles retained privately. The CRM has one active opt-in.
- [x] Verified 2,297 private historical orders and 5,510 items. All orders have items. Seven phone matches remain historical candidates only. Verified all six review reasons, balances and net payments against the archive. Live orders remained at 16 and marketing email rows at four.
- [ ] Build admin search and lifetime spending separately. Filter on review_reason for the six manual reviews, not payment_mismatch (75 original CSV differences).
- [x] Verified customer history against the signed-in verified email. Browser checks excluded another email and phone-only candidates. Temporary test records were removed.
- [x] Verified and deployed the legacy URL redirect rules. All 1,595 live redirect checks and 12 destination page checks passed. The six-product catalog fingerprint was unchanged. Keep transaction histories, products, inventory, discounts and Venture files for reference only.

## Current state

| Area | State |
|---|---|
| Stripe | Live restricted key on Vercel Production. The live webhook is active on motorelement.vercel.app. Test delivery to production is disabled. |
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
- [x] Archived and verified all eight Shopify exports and verified legacy redirects.
- [x] Checked web test orders on 2026-12-17. Seven expired and one was cancelled. None had a Printify order ID. The other eight orders were Etsy orders. Keep the records for audit.
- [x] Leave the 99 older Printify orders on hold untouched per owner instruction. Their origin remains unverified.
- [x] Weekly encrypted database and Storage backups run Sundays at 03:17 UTC with 56-day retention. Verified both downloads, restored Shopify history locally and verified 205 files against the snapshot on 2026-12-17. Full project recovery rehearsal remains open.
- [x] Verified the only existing Auth account has confirmed email and the admin role on 2026-12-17.
- [x] knip / lint cleanup. knip reports no issues. Its `types/supabase.ts` ignore covers the generated `Tables` helpers.
- [x] Update `CLAUDE.md`.
- [x] Canonical, sitemap, robots and OG URLs use `siteUrl()` (`SITE_URL`, then `NEXT_PUBLIC_SITE_URL`).
- [x] Em dashes removed from page titles and metadata.
- [x] 301 redirects for the old Shopify URL patterns in `next.config.mjs`.

### Switch
- [x] Deployed live restricted Stripe credentials and webhook secret to Production on 2026-12-17. Verified the production alias, successful live promotion code read and rejection of invalid signatures. Motor Element Production is active for five events. Disabled the three Splitit endpoints.
- [x] Disabled the Stripe test webhook targeting production. Keep Preview and Development on test keys.
- [ ] Verify the first genuine order in Stripe, webhook deliveries, admin and Printify. No live charge or refund was made during setup.
- [ ] Six Printify webhook registrations confirmed on motorelement.vercel.app/api/webhooks/printify. Verify signed delivery and update the host at cutover.
- [x] Resend: motorelement.com sending domain verified (`EMAIL_FROM` should be `orders@motorelement.com`).
- [ ] Set `CRON_SECRET` and `MARKETING_UNSUBSCRIBE_SECRET` everywhere they are missing (they are missing from the local `.env`).
- [ ] Point motorelement.com at Vercel. Set `SITE_URL` / `NEXT_PUBLIC_SITE_URL` to `https://motorelement.com`.

### After switching
- [ ] Check PostHog errors and Vercel logs for the first days.

### Go-live runbook

1. Before the switch: archives taken, backups on, staff roles set, test orders cancelled in Printify.
2. Keep the existing live Stripe destination on motorelement.vercel.app until DNS and TLS are verified. If moving it, edit the existing URL to use the canonical host and verify direct delivery without redirects. Avoid a duplicate destination.
3. Printify: point the webhook at `/api/webhooks/printify` and set `PRINTIFY_WEBHOOK_SECRET`.
4. Secrets: set `CRON_SECRET` and `MARKETING_UNSUBSCRIBE_SECRET` (32+ chars) wherever missing.
5. Domain: add `motorelement.com` and `www.motorelement.com` to the Vercel project. Change DNS at the registrar to the records Vercel shows. Set `SITE_URL` and `NEXT_PUBLIC_SITE_URL` to `https://motorelement.com` on Production, then redeploy.
6. Check: `curl -I https://motorelement.com` (certificate and 200), `curl -I https://motorelement.com/pages/contact-us` (301 to `/contact`), and `curl -I https://motorelement.com/products/<old-handle>` (301).
7. Watch: PostHog errors and Vercel runtime logs for the first days.

For domain rollback, preserve Stripe delivery to the working Vercel endpoint for outstanding live payments before routing storefront traffic back to Shopify.

---

## PR C — Etsy order import (activate PR 28)

- [x] Create the Etsy app and get approval.
- [x] Set `ETSY_API_KEY` and `ETSY_SHARED_SECRET` on Vercel.
- [x] Connect the shop in admin and run a first import. (Review import works.)

---

## Watch items (no code needed now)

- **Printify express is not confirmed for the shop.** Our tee (blueprint 6, Monster Digital) supports express to the US in the catalog, but the shop quote only returned standard. When the first express order comes in, check that the Printify order is on express. If Printify rejects it, the order is created as standard and you get an admin alert to switch it by hand.
- Production checkout is live. Keep automated payment tests in an isolated test environment.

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

## Historical order interfaces — 2026-12-17

Implemented paginated Shopify history at /admin/orders/history and /account. Admin has a manual review filter for the six recorded balances. Customer history uses the verified session email and excludes phone-only candidates. Existing account order history remains visible.

The restricted read_shopify_history reader was applied in production. API checks passed for pagination, six flags, email isolation and anonymous denial. TypeScript, lint and the production build passed. Commit 33f41ef deployed to motorelement.vercel.app. Verified admin pagination, expanded details for all six review flags and the signed-in account section. The user-owned emails had no imported purchases, so populated customer history was tested with temporary labelled records. The browser showed only the matching email purchase and excluded another email, phone-only candidates and admin review notes. Test records were removed. Final counts were 3,159 profiles, 2,297 historical orders, 5,510 items, six reviews, 16 live orders and four marketing email rows. Historical-only sign-in eligibility passed mocked flow tests. A real sign-in email to a historical customer was not sent.

Reconcile both dashboard-applied migrations with Supabase migration history before a future database push.

## Shopify redirect verification — 2026-12-17

The redirect configuration covers 561 exported redirects, 799 archived product handles and 154 current page and collection sitemap URLs. The combined audit contains 1,604 distinct paths. Of these, 1,595 redirect directly to current destinations, three are existing pages and six are obsolete platform endpoints excluded from storefront redirects.

Canvas and poster URLs lead to the current canvas and poster products. Nested collection product URLs redirect directly without an intermediate product URL. Ambiguous apparel, discontinued merchandise, brand collections and custom-art pages lead to the current catalog. Sponsorship and affiliation links lead to Contact. Customer's Corner URLs preserve the current gallery. Legacy external hosts are not restored.

No products were imported or created. Commit 26adde1 deployed to motorelement.vercel.app. All 1,595 live 301 checks preserved campaign parameters, destinations and section anchors. All 12 public destination pages returned 200. Browser checks confirmed poster, canvas, privacy, Contact and catalog destinations. The product count remained six and its fingerprint matched the pre-release catalog. The production build and both URL regression tests passed. Repeat representative checks on motorelement.com after the DNS switch.

Repeat the local coverage check with `node scripts/check-shopify-redirects.cjs "/path/to/archive"`. Supply a deployment URL as the second argument for live redirect and destination checks. An optional third argument accepts public sitemap URLs in a JSON array and excludes external image hosts. Shopify's blog sitemap returned 404 during this check.
