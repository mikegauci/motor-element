export type ShippingMethod = 'standard' | 'express'

export const STANDARD_SHIPPING_CENTS = 599
const EXPRESS_SHIPPING_CENTS = 1299

const STANDARD_SHIPPING_LABEL = 'Standard shipping'
const EXPRESS_SHIPPING_LABEL = 'Express shipping'

export const STANDARD_SHIPPING_ESTIMATE = 'About 1 to 2 weeks'
export const EXPRESS_SHIPPING_ESTIMATE = 'Under 1 week · 3 to 6 business days'

export const EXPRESS_SHIPPING_COUNTRY = 'US'
const EXPRESS_PRODUCT_TYPE = 't-shirt'

export const EXPRESS_DESIGNER_NOTE =
  'Designer artwork takes 1 to 2 days before printing starts, on top of the express delivery time.'

export function isShippingMethod(value: unknown): value is ShippingMethod {
  return value === 'standard' || value === 'express'
}

export function shippingCents(method: ShippingMethod) {
  return method === 'express' ? EXPRESS_SHIPPING_CENTS : STANDARD_SHIPPING_CENTS
}

export function shippingLabel(method: ShippingMethod) {
  return method === 'express' ? EXPRESS_SHIPPING_LABEL : STANDARD_SHIPPING_LABEL
}

export function isExpressEligible(productTypes: string[]) {
  return (
    productTypes.length > 0 &&
    productTypes.every((type) => type === EXPRESS_PRODUCT_TYPE)
  )
}
