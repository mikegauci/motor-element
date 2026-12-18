import { NextResponse } from 'next/server'
import { enforceRateLimits, ipRule, isSameOriginRequest } from '@/lib/api/rateLimit'
import { readJsonBody } from '@/lib/api/imageInput'
import { emailRateKey } from '@/lib/api/timing'
import { safeReturnPath, sendDesignSignInLink } from '@/lib/auth/customerSignIn'
import { withErrorCapture } from '@/lib/observability/server'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

const MAX_BODY_BYTES = 2 * 1024
const EMAIL_PATTERN = /^[^\s@<>()",;:]+@[^\s@<>()",;:]+\.[^\s@<>()",;:]{2,}$/

type DesignLinkBody = { email?: unknown; next?: unknown }

async function handleDesignLink(request: Request) {
  if (!isSameOriginRequest(request)) {
    return NextResponse.json({ error: 'Forbidden' }, { status: 403 })
  }

  const limited = await enforceRateLimits([
    ipRule(request, 'design-link', 5, 15 * 60, 'Too many sign-in requests. Please wait a few minutes and try again.'),
    ipRule(request, 'design-link-daily', 20, 24 * 60 * 60, 'Too many sign-in requests today. Please try again tomorrow.'),
  ])
  if (limited) return limited

  const parsed = await readJsonBody<DesignLinkBody>(request, MAX_BODY_BYTES)
  if (parsed.response) return parsed.response
  const body = parsed.data ?? {}

  const email = typeof body.email === 'string' ? body.email.trim().toLowerCase().slice(0, 254) : ''
  if (!EMAIL_PATTERN.test(email)) {
    return NextResponse.json({ error: 'Enter a valid email address.' }, { status: 400 })
  }

  const emailLimited = await enforceRateLimits([
    { key: emailRateKey('design-link', email), limit: 3, windowSec: 60 * 60, message: 'A link was sent recently. Check your inbox, or try again in an hour.' },
  ])
  if (emailLimited) return emailLimited

  const next = safeReturnPath(body.next)
  const result = await sendDesignSignInLink(email, next.startsWith('/product/') ? next : '/account')
  if (result === 'failed') {
    return NextResponse.json(
      { error: "We couldn't send a sign-in link right now. Please try again shortly." },
      { status: 503 },
    )
  }
  return NextResponse.json({ ok: true })
}

export const POST = withErrorCapture('generate', handleDesignLink)
