import { challenge } from '@/lib/api/challenge'
import { reserve } from '@/lib/api/budget'
import { NextResponse } from 'next/server'
import { createSignedUpload, isSignedUploadKind, parseDesignId } from '@/lib/downloads/privateDownloads'
import { enforceRateLimits, ipRule, isSameOriginRequest } from '@/lib/api/rateLimit'
import { readJsonBody } from '@/lib/api/imageInput'

export const runtime = 'nodejs'

const PUBLIC_UPLOAD_KINDS = [
  'print',
  'text',
  'thumbnail',
  'download',
  'corner-photo',
  'corner-mockup',
  'design-asset',
] as const

export async function POST(request: Request) {
  if (!isSameOriginRequest(request)) {
    return NextResponse.json({ error: 'Forbidden' }, { status: 403 })
  }

  const check = await challenge(request, 'direct-upload')
  if (check) return check
  const limited = await enforceRateLimits([
    ipRule(request, 'direct-upload', 40, 10 * 60, 'Too many saves. Please wait a few minutes and try again.'),
  ])
  if (limited) return limited

  const parsed = await readJsonBody<{ kind?: unknown; designId?: unknown }>(request, 1024)
  if (parsed.response) return parsed.response
  const kind = parsed.data?.kind
  if (!isSignedUploadKind(kind, PUBLIC_UPLOAD_KINDS)) {
    return NextResponse.json({ error: 'Invalid upload kind' }, { status: 400 })
  }

  try {
    const blocked = await reserve('upload')
    if (blocked) return blocked
    const { bucket, path, token, ref, publicUrl } = await createSignedUpload(kind, parseDesignId(parsed.data?.designId))
    return NextResponse.json({ bucket, path, token, ref, publicUrl })
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : String(err)
    console.error('[uploads] signed upload failed', kind, message)
    return NextResponse.json({ error: 'Could not prepare upload' }, { status: 500 })
  }
}
