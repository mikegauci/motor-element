import { randomUUID } from 'node:crypto'
import { getServiceClient, datedPath, buildPublicUrl, uploadToStorage } from '@/lib/supabase/storage'

type PersistResult = {
  publicUrl: string
  storagePath: string
}

const BUCKET = 'backgrounds'

async function linkToGeneration(
  supabase: NonNullable<ReturnType<typeof getServiceClient>>,
  requestId: string,
  storagePath: string,
) {
  const { data } = await supabase
    .from('generated_backgrounds')
    .select('id, metadata')
    .eq('metadata->>fal_request_id', requestId)
    .limit(1)
    .maybeSingle()
  if (!data) return
  const metadata = (data.metadata && typeof data.metadata === 'object' ? data.metadata : {}) as Record<string, unknown>
  await supabase
    .from('generated_backgrounds')
    .update({ metadata: { ...metadata, cutout_storage_path: storagePath } })
    .eq('id', data.id)
}

export async function persistCustomBackgroundPng({
  buffer,
  label,
  requestId,
}: {
  buffer: Buffer
  label?: string
  requestId?: string
}): Promise<PersistResult | null> {
  const supabase = getServiceClient()
  if (!supabase || !buffer?.length) return null

  const slug = (label || '').replace(/[^a-z0-9]+/gi, '-').slice(0, 40).toLowerCase()
  const fileName = slug ? `${slug}-${randomUUID().slice(0, 8)}.png` : `${randomUUID()}.png`
  const storagePath = requestId
    ? `cutouts/${requestId}-${randomUUID().slice(0, 8)}.png`
    : datedPath('custom', fileName)

  await uploadToStorage(supabase, BUCKET, storagePath, buffer, 'image/png')
  if (requestId) {
    await linkToGeneration(supabase, requestId, storagePath).catch((err) =>
      console.error('[save-background] link failed', err instanceof Error ? err.message : err),
    )
  }
  return { publicUrl: buildPublicUrl(BUCKET, storagePath), storagePath }
}
