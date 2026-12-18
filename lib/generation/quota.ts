import { randomUUID } from 'node:crypto'
import { cookies } from 'next/headers'
import { getSessionUser } from '@/lib/auth/admin'
import { isAdminUser } from '@/lib/auth/roles'
import {
  enforceRateLimits,
  ipRule,
  peekRateLimit,
  recordRateLimitHit,
  type RateLimitRule,
} from '@/lib/api/rateLimit'
import { sendAdminAlert } from '@/lib/email/sendAdminAlert'
import { captureServerError } from '@/lib/observability/server'
import { SIGN_IN_REQUIRED_CODE } from './quotaEvents'

type GenerationBucket = 'design' | 'edit'
type GenerationTier = 'anonymous' | 'signed_in' | 'admin'

const GENERATION_QUOTAS: Record<Exclude<GenerationTier, 'admin'>, Record<GenerationBucket, number>> = {
  anonymous: { design: 5, edit: 10 },
  signed_in: { design: 15, edit: 30 },
}

const ANONYMOUS_DESIGNS_PER_IP = 10
const SITE_ALERT_THRESHOLD = 100
const SESSION_COOKIE = 'me_gen_sid'
const DAY_SEC = 24 * 60 * 60

const QUOTA_EXCEEDED_CODE = 'GENERATION_QUOTA_EXCEEDED'

type QuotaSubject = { tier: GenerationTier; key: string | null }

function generationSessionId() {
  const store = cookies()
  const existing = store.get(SESSION_COOKIE)?.value
  if (existing && /^[0-9a-f-]{36}$/.test(existing)) return existing
  const sid = randomUUID()
  store.set(SESSION_COOKIE, sid, {
    httpOnly: true,
    sameSite: 'lax',
    secure: process.env.NODE_ENV === 'production',
    path: '/',
    maxAge: 30 * DAY_SEC,
  })
  return sid
}

async function quotaSubject(): Promise<QuotaSubject> {
  const user = await getSessionUser().catch(() => null)
  if (isAdminUser(user)) return { tier: 'admin', key: null }
  if (user) return { tier: 'signed_in', key: `user:${user.id}` }
  return { tier: 'anonymous', key: `sid:${generationSessionId()}` }
}

function quotaKey(bucket: GenerationBucket, subjectKey: string) {
  return `generate:${bucket}:${subjectKey}`
}

function quotaRule(subject: QuotaSubject, bucket: GenerationBucket): RateLimitRule {
  const anonymous = subject.tier === 'anonymous'
  const limit = GENERATION_QUOTAS[anonymous ? 'anonymous' : 'signed_in'][bucket]
  const noun = bucket === 'design' ? 'designs' : 'edits'
  return {
    key: quotaKey(bucket, subject.key as string),
    limit,
    windowSec: DAY_SEC,
    code: anonymous ? SIGN_IN_REQUIRED_CODE : QUOTA_EXCEEDED_CODE,
    message: anonymous
      ? `You have used your ${limit} free ${noun} for today. Sign in with your email to keep designing.`
      : `You have used all ${limit} ${noun} for today. Please come back tomorrow, or contact us if you need more.`,
  }
}

async function countSiteGeneration() {
  const day = new Date().toISOString().slice(0, 10)
  const { hits } = await recordRateLimitHit({
    key: `generate:site:${day}`,
    limit: Number.MAX_SAFE_INTEGER,
    windowSec: 2 * DAY_SEC,
  })
  if (hits !== SITE_ALERT_THRESHOLD) return
  try {
    await sendAdminAlert({
      subject: `AI generations passed ${SITE_ALERT_THRESHOLD} today`,
      lines: [
        ['Date (UTC)', day],
        ['Generations so far', hits],
        ['Note', 'Generation is still running. Check fal.ai spend and admin Generations for unusual activity.'],
      ],
    })
  } catch (err) {
    await captureServerError(err, 'generate', { step: 'site_generation_alert' })
  }
}

export async function enforceGenerationQuota(
  request: Request,
  bucket: GenerationBucket,
): Promise<Response | null> {
  const subject = await quotaSubject()
  if (subject.tier === 'admin') return null
  const rules: RateLimitRule[] = [
    ipRule(request, 'generate', 10, 10 * 60, 'You are generating designs too quickly. Please wait a few minutes and try again.'),
    ipRule(request, 'generate-day', 60, DAY_SEC, 'Daily design limit reached for this network. Please try again tomorrow.'),
    quotaRule(subject, bucket),
  ]
  if (subject.tier === 'anonymous' && bucket === 'design') {
    rules.push({
      ...ipRule(
        request,
        'generate-anon-design',
        ANONYMOUS_DESIGNS_PER_IP,
        DAY_SEC,
        'Free designs for this network are used up for today. Sign in with your email to keep designing.',
      ),
      code: SIGN_IN_REQUIRED_CODE,
    })
  }
  const limited = await enforceRateLimits(rules)
  if (limited) return limited
  await countSiteGeneration()
  return null
}

export async function readGenerationQuota() {
  const subject = await quotaSubject()
  if (subject.tier === 'admin' || !subject.key) {
    return { tier: subject.tier, design: null, edit: null }
  }
  const limits = GENERATION_QUOTAS[subject.tier]
  const [designUsed, editUsed] = await Promise.all([
    peekRateLimit(quotaKey('design', subject.key)),
    peekRateLimit(quotaKey('edit', subject.key)),
  ])
  return {
    tier: subject.tier,
    design: { limit: limits.design, remaining: Math.max(0, limits.design - designUsed) },
    edit: { limit: limits.edit, remaining: Math.max(0, limits.edit - editUsed) },
  }
}
