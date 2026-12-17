import { requireServiceClient } from '@/lib/supabase/storage'
import { getOrderById } from '@/lib/supabase/queries/orders'
import { getStorefrontProductsByIds } from '@/lib/supabase/queries/products'
import { sanitizeBriefImageUrl } from '@/lib/email/safeImageUrl'
import { BRAND_TEE_NAME } from '@/lib/shop/upsells'
import type { Order } from '@/types/order'

const REVIEWABLE_STATUSES = ['shipped', 'delivered'] as const

interface ReviewableOrder {
  order: Order
  firstName: string
  productNames: string[]
  thumbnailUrl: string | null
  reviewed: boolean
  eligible: boolean
}

export function firstNameFrom(fullName: string | null | undefined) {
  const first = fullName?.trim().split(/\s+/)[0] ?? ''
  return first.slice(0, 40)
}

export function isReviewableOrder(order: Order) {
  return (
    order.channel !== 'etsy' &&
    (REVIEWABLE_STATUSES as readonly string[]).includes(order.status) &&
    order.amountRefunded === 0
  )
}

export async function orderHasReview(orderId: string) {
  const { data, error } = await requireServiceClient()
    .from('reviews')
    .select('id')
    .eq('order_id', orderId)
    .limit(1)
  if (error) throw new Error(`review lookup: ${error.message}`)
  return (data?.length ?? 0) > 0
}

async function orderProductNames(order: Order) {
  const items = order.items ?? []
  const { data: products } = await getStorefrontProductsByIds(
    Array.from(new Set(items.map((item) => item.productId)))
  )
  const names = new Map((products ?? []).map((product) => [product.id, product.name]))
  return Array.from(
    new Set(
      items.map((item) =>
        item.customization?.lineKind === 'brand' ? BRAND_TEE_NAME : names.get(item.productId) ?? 'Custom item'
      )
    )
  )
}

function orderThumbnail(order: Order) {
  for (const item of order.items ?? []) {
    const url =
      sanitizeBriefImageUrl(item.customization?.thumbnailUrl) ??
      sanitizeBriefImageUrl(item.frontArtworkUrl) ??
      sanitizeBriefImageUrl(item.backArtworkUrl)
    if (url) return url
  }
  return null
}

export async function loadReviewableOrder(orderId: string): Promise<ReviewableOrder | null> {
  const { data: order, error } = await getOrderById(orderId)
  if (error) throw new Error(`order lookup: ${error}`)
  if (!order) return null
  const [productNames, reviewed] = await Promise.all([orderProductNames(order), orderHasReview(order.id)])
  return {
    order,
    firstName: firstNameFrom(order.shippingAddress?.name),
    productNames,
    thumbnailUrl: orderThumbnail(order),
    reviewed,
    eligible: isReviewableOrder(order),
  }
}

export function reviewProductLabel(productNames: string[]) {
  return productNames.length === 1 ? productNames[0] : null
}
