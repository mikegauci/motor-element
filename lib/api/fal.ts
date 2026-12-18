import { reserve } from '@/lib/api/budget'
import { fal } from '@fal-ai/client'

const FOREGROUND_MASK_MODEL = 'fal-ai/birefnet/v2'
const FOREGROUND_MASK_MAX_BYTES = 8 * 1024 * 1024

export async function uploadImageBuffer(buffer: Buffer, mime: string): Promise<string> {
  const blob = new Blob([new Uint8Array(buffer)], { type: mime })
  return fal.storage.upload(blob)
}

export async function fetchForegroundMask(imageUrl: string, timeoutMs: number): Promise<Buffer> {
  if (await reserve('ai')) throw new Error('AI capacity unavailable')
  const signal = AbortSignal.timeout(timeoutMs)
  const result = await fal.subscribe(FOREGROUND_MASK_MODEL, {
    input: {
      image_url: imageUrl,
      model: 'General Use (Light)',
      operating_resolution: '1024x1024',
      output_format: 'png',
      output_mask: true,
    },
    abortSignal: signal,
  })
  const maskUrl = (result.data as { mask_image?: { url?: string } })?.mask_image?.url
  if (!maskUrl) throw new Error('Foreground mask missing from response')
  const res = await fetch(maskUrl, { signal })
  if (!res.ok) throw new Error(`Foreground mask fetch failed: ${res.status}`)
  const bytes = Buffer.from(await res.arrayBuffer())
  if (bytes.length > FOREGROUND_MASK_MAX_BYTES) throw new Error('Foreground mask too large')
  return bytes
}
