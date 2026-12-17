import { requireServiceClient } from '@/lib/supabase/storage'
import { createReviewRewardCode, REVIEW_REWARD_PERCENT_OFF } from '@/lib/stripe/reviewRewardCode'
import { renderReviewRewardEmail, type MarketingCode } from '@/lib/email/templates/marketingEmails'
import { sendMarketingEmail } from '@/lib/marketing/sendMarketingEmail'
import { isMarketingSuppressed } from '@/lib/marketing/suppression'
import { hasUnsubscribeSecret, unsubscribePageUrl } from '@/lib/marketing/unsubscribeToken'
import { captureServerError } from '@/lib/observability/server'
import { firstNameFrom } from './orderReview'

const SKIPPED_PREFIX = 'skipped_'
const RETRY_AFTER_MS = 10 * 60 * 1000
const RETRY_WINDOW_MS = 7 * 24 * 60 * 60 * 1000

interface RewardRow {
  id: string
  author_name: string
  order_id: string | null
  reward_promotion_code_id: string | null
  reward_promotion_code: string | null
  reward_expires_at: string | null
  reward_sent_at: string | null
}

const REWARD_COLUMNS =
  'id, author_name, order_id, reward_promotion_code_id, reward_promotion_code, reward_expires_at, reward_sent_at'

function errorMessage(err: unknown) {
  return err instanceof Error ? err.message : String(err)
}

async function updateReview(id: string, values: Record<string, string | null>) {
  const { error } = await requireServiceClient().from('reviews').update(values).eq('id', id)
  if (error) console.error('[review-reward] review update failed', id, error.message)
}

async function ensureRewardCode(row: RewardRow): Promise<MarketingCode> {
  if (row.reward_promotion_code_id && row.reward_promotion_code && row.reward_expires_at) {
    return {
      code: row.reward_promotion_code,
      percentOff: REVIEW_REWARD_PERCENT_OFF,
      expiresAt: new Date(row.reward_expires_at),
    }
  }
  const code = await createReviewRewardCode(row.id)
  await updateReview(row.id, {
    reward_promotion_code_id: code.id,
    reward_promotion_code: code.code,
    reward_expires_at: code.expiresAt.toISOString(),
  })
  return { code: code.code, percentOff: code.percentOff, expiresAt: code.expiresAt }
}

async function orderEmail(orderId: string) {
  const { data, error } = await requireServiceClient()
    .from('orders')
    .select('customer_email')
    .eq('id', orderId)
    .maybeSingle()
  if (error) throw new Error(`order email lookup: ${error.message}`)
  return data?.customer_email?.trim().toLowerCase() || null
}

async function emailReward(row: RewardRow, code: MarketingCode) {
  if (row.reward_sent_at || !row.order_id) return
  const email = await orderEmail(row.order_id)
  if (!email) {
    await updateReview(row.id, { reward_error: `${SKIPPED_PREFIX}no_email` })
    return
  }
  if (!hasUnsubscribeSecret()) {
    await updateReview(row.id, { reward_error: 'MARKETING_UNSUBSCRIBE_SECRET is not set' })
    return
  }
  const suppressed = await isMarketingSuppressed(email)
  if (suppressed) {
    await updateReview(row.id, { reward_error: `${SKIPPED_PREFIX}${suppressed}` })
    return
  }
  const rendered = renderReviewRewardEmail({
    firstName: firstNameFrom(row.author_name) || null,
    code,
    unsubscribeUrl: unsubscribePageUrl(email),
  })
  const { id, error } = await sendMarketingEmail({
    to: email,
    ...rendered,
    idempotencyKey: `review-reward/${row.id}`,
  })
  if (error) {
    await updateReview(row.id, { reward_error: error.slice(0, 2000) })
    return
  }
  await updateReview(row.id, { reward_email_id: id, reward_sent_at: new Date().toISOString(), reward_error: null })
}

async function loadRewardRow(reviewId: string) {
  const { data, error } = await requireServiceClient()
    .from('reviews')
    .select(REWARD_COLUMNS)
    .eq('id', reviewId)
    .maybeSingle()
  if (error) throw new Error(`review lookup: ${error.message}`)
  return data as RewardRow | null
}

export async function grantReviewReward(reviewId: string): Promise<MarketingCode | null> {
  const row = await loadRewardRow(reviewId)
  if (!row?.order_id) return null
  let code: MarketingCode
  try {
    code = await ensureRewardCode(row)
  } catch (err) {
    await captureServerError(err, 'marketing_cron', { step: 'review_reward_code', reviewId })
    await updateReview(row.id, { reward_error: `stripe: ${errorMessage(err)}`.slice(0, 2000) })
    return null
  }
  try {
    await emailReward(row, code)
  } catch (err) {
    await captureServerError(err, 'resend', { step: 'review_reward_email', reviewId })
    await updateReview(row.id, { reward_error: errorMessage(err).slice(0, 2000) })
  }
  return code
}

export async function retryPendingReviewRewards() {
  const now = Date.now()
  const { data, error } = await requireServiceClient()
    .from('reviews')
    .select('id, reward_error')
    .not('order_id', 'is', null)
    .is('reward_sent_at', null)
    .lt('created_at', new Date(now - RETRY_AFTER_MS).toISOString())
    .gt('created_at', new Date(now - RETRY_WINDOW_MS).toISOString())
    .limit(10)
  if (error) throw new Error(`retryPendingReviewRewards: ${error.message}`)
  let retried = 0
  for (const row of data ?? []) {
    if (row.reward_error?.startsWith(SKIPPED_PREFIX)) continue
    await grantReviewReward(row.id)
    retried += 1
  }
  return retried
}
