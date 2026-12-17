import { createHmac, timingSafeEqual } from 'node:crypto'
import { siteUrl } from '@/lib/email/layout'

const REVIEW_LINK_DAYS = 60
const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/

function secret() {
  return process.env.MARKETING_UNSUBSCRIBE_SECRET?.trim() || null
}

function sign(payload: string, key: string) {
  return createHmac('sha256', key).update(`review:${payload}`).digest('base64url')
}

function createReviewToken(orderId: string, now = Date.now()) {
  const key = secret()
  if (!key) throw new Error('MARKETING_UNSUBSCRIBE_SECRET is not set')
  const expires = Math.floor(now / 1000) + REVIEW_LINK_DAYS * 24 * 60 * 60
  const payload = `${orderId}.${expires.toString(36)}`
  return `${payload}.${sign(payload, key)}`
}

export function reviewPageUrl(orderId: string) {
  return `${siteUrl()}/review?t=${encodeURIComponent(createReviewToken(orderId))}`
}

export function verifyReviewToken(token: unknown): { orderId: string } | null {
  const key = secret()
  if (!key || typeof token !== 'string' || token.length > 200) return null
  const parts = token.split('.')
  if (parts.length !== 3) return null
  const [orderId, expiresRaw, signature] = parts
  if (!UUID_PATTERN.test(orderId)) return null
  const expires = parseInt(expiresRaw, 36)
  if (!Number.isFinite(expires) || expires * 1000 < Date.now()) return null
  const expected = Buffer.from(sign(`${orderId}.${expiresRaw}`, key))
  const given = Buffer.from(signature)
  if (expected.length !== given.length || !timingSafeEqual(expected, given)) return null
  return { orderId }
}
