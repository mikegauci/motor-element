export type ShippingMethod = 'standard' | 'express'

export const STANDARD_SHIPPING_CENTS = 599
const EXPRESS_SHIPPING_CENTS = 1299

const STANDARD_SHIPPING_LABEL = 'Standard shipping'
const EXPRESS_SHIPPING_LABEL = 'Expedited shipping'
const EXPRESS_CHECKOUT_LABEL = 'Expedited (under 1 week) – US only'

export const STANDARD_SHIPPING_ESTIMATE = 'About 1–2 weeks'
export const EXPRESS_SHIPPING_ESTIMATE = '3–6 business days'

export const EXPRESS_SHIPPING_COUNTRY = 'US'
const EXPRESS_PRODUCT_TYPE = 't-shirt'

export const EXPRESS_DESIGNER_NOTE =
  'Designer artwork takes 1–2 days before printing starts, on top of the expedited delivery time.'

export function isShippingMethod(value: unknown): value is ShippingMethod {
  return value === 'standard' || value === 'express'
}

export function shippingCents(method: ShippingMethod) {
  return method === 'express' ? EXPRESS_SHIPPING_CENTS : STANDARD_SHIPPING_CENTS
}

export function shippingLabel(method: ShippingMethod) {
  return method === 'express' ? EXPRESS_SHIPPING_LABEL : STANDARD_SHIPPING_LABEL
}

export function checkoutShippingLabel(method: ShippingMethod) {
  return method === 'express' ? EXPRESS_CHECKOUT_LABEL : STANDARD_SHIPPING_LABEL
}

export function isExpressEligible(productTypes: string[]) {
  return (
    productTypes.length > 0 &&
    productTypes.every((type) => type === EXPRESS_PRODUCT_TYPE)
  )
}
