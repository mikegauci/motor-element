import { ARTWORK, artworkUrl } from "@/lib/downloads/artwork";
import { randomUUID } from 'node:crypto'
import { getServiceClient, datedPath, uploadWithDbInsert } from '@/lib/supabase/storage'

type PersistArtworkResult = {
  id: string
  publicUrl: string
  storagePath: string
  bucket: string
}

export async function persistArtworkPngBuffer({
  buffer,
  contentType = 'image/png',
  metadata = {},
}: {
  buffer: Buffer
  contentType?: string
  metadata?: Record<string, unknown>
}): Promise<PersistArtworkResult | null> {
  const supabase = getServiceClient()
  if (!supabase || !buffer?.length) return null

  const ct = String(contentType || 'image/png').split(';')[0].trim() || 'image/png'
  const folder = metadata.kind === 'customer_photo' ? 'customer-photos' : 'designer-references'
  const path = datedPath(folder, `${randomUUID()}.png`)

  const result = await uploadWithDbInsert(supabase, {
    bucket: ARTWORK,
    storagePath: path,
    data: buffer,
    contentType: ct,
    table: 'artwork',
    row: { storage_path: path, content_type: ct, bytes: buffer.length, metadata },
  })
  return { ...result, publicUrl: artworkUrl(path) }
}
