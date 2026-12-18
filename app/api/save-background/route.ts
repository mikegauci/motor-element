import { reserve } from '@/lib/api/budget'
import { persistCustomBackgroundPng } from '@/lib/customizer/persistCustomBackground'
import { enforceRateLimits, ipRule } from '@/lib/api/rateLimit'
import { checkImageDataUrl, imageError, readJsonBody } from '@/lib/api/imageInput'

export const runtime = 'nodejs'

const MAX_BYTES = 10 * 1024 * 1024
const MAX_LABEL_LENGTH = 200
const REQUEST_ID_PATTERN = /^[0-9a-f-]{36}$/i

export async function POST(request: Request) {
  const limited = await enforceRateLimits([
    ipRule(request, 'save-background', 30, 10 * 60, 'Too many saves. Please wait a few minutes and try again.'),
  ])
  if (limited) return limited

  try {
    const parsed = await readJsonBody<{ imageDataUrl?: string; label?: string; requestId?: string }>(
      request,
      Math.ceil((MAX_BYTES * 4) / 3) + 64 * 1024,
    )
    if (parsed.response) return parsed.response
    const body = parsed.data ?? {}

    if (!body.imageDataUrl || typeof body.imageDataUrl !== 'string') {
      return Response.json({ error: 'Missing imageDataUrl' }, { status: 400 })
    }

    const check = checkImageDataUrl(body.imageDataUrl, MAX_BYTES, ['image/png'])
    if (!check.ok) return imageError(check, 'imageDataUrl')

    const blocked = await reserve('upload')
    if (blocked) return blocked
    const result = await persistCustomBackgroundPng({
      buffer: check.buffer,
      label: typeof body.label === 'string' ? body.label.slice(0, MAX_LABEL_LENGTH) : undefined,
      requestId:
        typeof body.requestId === 'string' && REQUEST_ID_PATTERN.test(body.requestId)
          ? body.requestId
          : undefined,
    })

    if (!result) {
      return Response.json(
        { error: 'Image storage is temporarily unavailable.' },
        { status: 503 },
      )
    }

    return Response.json(result)
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : String(err)
    console.error('[save-background]', message)
    return Response.json({ error: 'Image processing failed. Please try again.' }, { status: 500 })
  }
}
