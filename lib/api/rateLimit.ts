import { getServiceClient } from '@/lib/supabase/storage'

export type RateLimitRule = {
  key: string
  limit: number
  windowSec: number
  message?: string
  code?: string
}

type RateLimitResult = {
  ok: boolean
  hits: number
  retryAfterSec: number
}

type Bucket = { count: number; resetAt: number }

const memoryBuckets = new Map<string, Bucket>()

function memoryHit(key: string, limit: number, windowSec: number): RateLimitResult {
  const now = Date.now()
  const existing = memoryBuckets.get(key)
  if (!existing || existing.resetAt <= now) {
    memoryBuckets.set(key, { count: 1, resetAt: now + windowSec * 1000 })
    return { ok: true, hits: 1, retryAfterSec: windowSec }
  }
  existing.count += 1
  return {
    ok: existing.count <= limit,
    hits: existing.count,
    retryAfterSec: Math.max(1, Math.ceil((existing.resetAt - now) / 1000)),
  }
}

export async function recordRateLimitHit(rule: RateLimitRule): Promise<RateLimitResult> {
  const supabase = getServiceClient()
  if (supabase) {
    const { data, error } = await supabase.rpc('rate_limit_hit', {
      p_key: rule.key,
      p_limit: rule.limit,
      p_window_seconds: rule.windowSec,
    })
    const row = Array.isArray(data) ? data[0] : data
    if (!error && row) {
      return {
        ok: Boolean(row.allowed),
        hits: Number(row.hits) || 0,
        retryAfterSec: Number(row.retry_after_seconds) || rule.windowSec,
      }
    }
    console.error('[rate-limit] durable limiter unavailable:', error?.message)
  }
  if (process.env.NODE_ENV === 'production' || rule.key.startsWith('budget:')) {
    return { ok: false, hits: 0, retryAfterSec: 60 }
  }
  return memoryHit(rule.key, rule.limit, rule.windowSec)
}

export async function enforceRateLimits(rules: RateLimitRule[]): Promise<Response | null> {
  const results = await Promise.all(rules.map(recordRateLimitHit))
  const blockedIndex = results.findIndex((r) => !r.ok)
  if (blockedIndex === -1) return null
  return rateLimitedResponse(rules[blockedIndex], results[blockedIndex].retryAfterSec)
}

function rateLimitedResponse(rule: RateLimitRule, retryAfterSec: number): Response {
  return Response.json(
    {
      error: rule.message ?? 'Too many requests. Please wait a moment and try again.',
      code: rule.code ?? 'RATE_LIMITED',
      retryAfterSec,
    },
    { status: 429, headers: { 'Retry-After': String(retryAfterSec) } },
  )
}

export async function peekRateLimit(key: string): Promise<number> {
  const supabase = getServiceClient()
  if (supabase) {
    const { data, error } = await supabase
      .from('rate_limits')
      .select('count, expires_at')
      .eq('key', key)
      .maybeSingle()
    if (!error) {
      if (!data || new Date(data.expires_at).getTime() <= Date.now()) return 0
      return Number(data.count) || 0
    }
  }
  const bucket = memoryBuckets.get(key)
  if (!bucket || bucket.resetAt <= Date.now()) return 0
  return bucket.count
}

function clientIp(request: Request): string {
  const forwarded = request.headers.get(process.env.VERCEL ? 'x-vercel-forwarded-for' : 'x-forwarded-for')
  if (forwarded) {
    const first = forwarded.split(',')[0]?.trim()
    if (first) return first
  }
  return request.headers.get('x-real-ip')?.trim() || 'unknown'
}

export function ipRule(
  request: Request,
  scope: string,
  limit: number,
  windowSec: number,
  message?: string,
): RateLimitRule {
  return { key: `${scope}:ip:${clientIp(request)}`, limit, windowSec, message }
}

export function isSameOriginRequest(request: Request): boolean {
  const origin = request.headers.get('origin')
  if (!origin) return false
  try {
    const originHost = new URL(origin).origin
    const requestHost = new URL(request.url).origin
    if (originHost === requestHost) return true
    const site = process.env.NEXT_PUBLIC_SITE_URL
    if (site) {
      return new URL(site).origin === originHost
    }
    return false
  } catch {
    return false
  }
}
