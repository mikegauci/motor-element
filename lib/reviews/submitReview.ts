import { requireServiceClient } from '@/lib/supabase/storage'
import type { MarketingCode } from '@/lib/email/templates/marketingEmails'
import { isReviewableOrder, orderHasReview } from './orderReview'
import { REVIEW_PHOTO_BUCKET } from './photos'
import { getOrderById } from '@/lib/supabase/queries/orders'
import { grantReviewReward } from './reviewReward'

export const MAX_REVIEW_PHOTO_BYTES = 4 * 1024 * 1024
const MAX_REVIEW_BODY = 1000
const MAX_REVIEW_NAME = 40

const DATE_LABEL = new Intl.DateTimeFormat('en-US', { month: 'short', year: 'numeric', timeZone: 'UTC' })

type SubmitReviewResult =
  | { ok: true; code: MarketingCode | null }
  | { ok: false; error: 'invalid' | 'not_found' | 'not_eligible' | 'already_reviewed' | 'photo' | 'failed'; message: string }

interface SubmitReviewInput {
  orderId: string
  rating: unknown
  body: unknown
  name: unknown
  photo: File | null
}

function photoType(bytes: Uint8Array): { mime: string; ext: string } | null {
  if (bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) return { mime: 'image/jpeg', ext: 'jpg' }
  if (bytes[0] === 0x89 && bytes[1] === 0x50 && bytes[2] === 0x4e && bytes[3] === 0x47) {
    return { mime: 'image/png', ext: 'png' }
  }
  const riff = String.fromCharCode(...Array.from(bytes.slice(0, 4)))
  const webp = String.fromCharCode(...Array.from(bytes.slice(8, 12)))
  if (riff === 'RIFF' && webp === 'WEBP') return { mime: 'image/webp', ext: 'webp' }
  return null
}

function cleanText(value: unknown, max: number) {
  if (typeof value !== 'string') return null
  const text = value.replace(/\r\n/g, '\n').trim()
  if (!text || text.length > max) return null
  return text
}

async function readPhoto(photo: File | null) {
  if (!photo || photo.size === 0) return { photo: null }
  if (photo.size > MAX_REVIEW_PHOTO_BYTES) return { error: 'Photos can be up to 4 MB.' }
  const bytes = new Uint8Array(await photo.arrayBuffer())
  const type = photoType(bytes)
  if (!type) return { error: 'Photos must be JPEG, PNG or WebP.' }
  return { photo: { bytes, ...type } }
}

export async function submitOrderReview(input: SubmitReviewInput): Promise<SubmitReviewResult> {
  const rating = typeof input.rating === 'string' ? Number(input.rating) : input.rating
  const body = cleanText(input.body, MAX_REVIEW_BODY)
  const name = cleanText(input.name, MAX_REVIEW_NAME)
  if (typeof rating !== 'number' || !Number.isInteger(rating) || rating < 1 || rating > 5) {
    return { ok: false, error: 'invalid', message: 'Choose a star rating.' }
  }
  if (!body) return { ok: false, error: 'invalid', message: 'Write a few words about your order.' }
  if (!name) return { ok: false, error: 'invalid', message: 'Add the name to show with your review.' }

  const photo = await readPhoto(input.photo)
  if ('error' in photo) return { ok: false, error: 'photo', message: photo.error ?? 'Photo rejected.' }

  const { data: order, error: orderError } = await getOrderById(input.orderId)
  if (orderError) throw new Error(`order lookup: ${orderError}`)
  if (!order) return { ok: false, error: 'not_found', message: 'We could not find this order.' }
  if (!isReviewableOrder(order)) {
    return { ok: false, error: 'not_eligible', message: 'This order can no longer be reviewed.' }
  }
  if (await orderHasReview(order.id)) {
    return { ok: false, error: 'already_reviewed', message: 'You have already reviewed this order. Thank you!' }
  }

  const supabase = requireServiceClient()
  const now = new Date()
  const { data: review, error } = await supabase
    .from('reviews')
    .insert({
      author_name: name,
      rating,
      body,
      date_label: DATE_LABEL.format(now),
      verified: true,
      published: false,
      incentivised: true,
      order_id: order.id,
      position: 0,
    })
    .select('id')
    .single()
  if (error) {
    if (error.code === '23505') {
      return { ok: false, error: 'already_reviewed', message: 'You have already reviewed this order. Thank you!' }
    }
    throw new Error(`review insert: ${error.message}`)
  }

  if (photo.photo) {
    const path = `${review.id}.${photo.photo.ext}`
    const { error: uploadError } = await supabase.storage
      .from(REVIEW_PHOTO_BUCKET)
      .upload(path, photo.photo.bytes, { contentType: photo.photo.mime, upsert: false })
    if (uploadError) {
      console.error('[reviews] photo upload failed', review.id, uploadError.message)
    } else {
      const { error: pathError } = await supabase.from('reviews').update({ photo_path: path }).eq('id', review.id)
      if (pathError) console.error('[reviews] photo path update failed', review.id, pathError.message)
    }
  }

  const code = await grantReviewReward(review.id)
  return { ok: true, code }
}
