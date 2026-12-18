type OrderRefInput = {
  id: string
  orderNumber?: number | null
}

export function orderRef({ id, orderNumber }: OrderRefInput): string {
  return orderNumber ? `#${orderNumber}` : id.slice(0, 8).toUpperCase()
}
