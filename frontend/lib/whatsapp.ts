import { CartItem, Order, Settings } from '@/types'
import { formatPrice } from '@/lib/utils'

export const WHATSAPP_NUMBER = '2347032835379'
export const WHATSAPP_NUMBER_DISPLAY = '+234 703 283 5379'

export function getWhatsAppNumber(settings?: Settings | null) {
  const raw = (settings?.whatsapp || WHATSAPP_NUMBER).replace(/[^\d]/g, '')
  return raw || WHATSAPP_NUMBER
}

export function getStoreName(settings?: Settings | null) {
  return settings?.storeName?.trim() || "GOD'S OWN STORE"
}

export function buildProductUrl(productId: string) {
  const base = (process.env.NEXT_PUBLIC_SITE_URL || 'https://godownstore.com.ng').replace(/\/$/, '')
  return `${base}/product/${productId}`
}

export function cartLineLabel(item: CartItem) {
  const parts = [item.selectedColor || item.product.color, item.selectedSize].filter(Boolean)
  return parts.length ? `${item.product.name} (${parts.join(' / ')})` : item.product.name
}

export function buildWhatsAppOrderMessage(args: {
  settings?: Settings | null
  order: Order
  customerName: string
  customerPhone: string
  includeReceiptPrompt?: boolean
}) {
  const { settings, order, customerName, customerPhone, includeReceiptPrompt } = args
  const storeName = getStoreName(settings)
  const lines: string[] = []
  lines.push(`Hello ${storeName},`)
  lines.push('')
  if (includeReceiptPrompt) {
    lines.push('I have completed payment for my order.')
    lines.push('')
  } else {
    lines.push('I would like to place an order.')
    lines.push('')
  }
  lines.push(`Order Reference: ${order.orderReference}`)
  lines.push(`Customer Name: ${customerName}`)
  lines.push(`Customer Phone: ${customerPhone}`)
  lines.push('')
  lines.push('Products Ordered:')
  order.items.forEach((item, idx) => {
    const variant = item.variantLabel ? ` (${item.variantLabel})` : ''
    lines.push(`${idx + 1}. ${item.name}${variant}`)
    lines.push(`   Quantity: ${item.quantity}`)
    lines.push(`   Unit Price: ${formatPrice(item.unitPrice)}`)
    lines.push(`   Line Total: ${formatPrice(item.lineTotal)}`)
    if (item.productUrl) lines.push(`   Product Link: ${item.productUrl.startsWith('http') ? item.productUrl : buildProductUrl(item.productId)}`)
    if (item.image) lines.push(`   Image: ${item.image}`)
  })
  lines.push('')
  lines.push(`Subtotal: ${formatPrice(order.subtotal)}`)
  lines.push(`Delivery Fee: ${formatPrice(order.deliveryFee)}`)
  lines.push(`Total Amount: ${formatPrice(order.total)}`)
  lines.push('')
  if (includeReceiptPrompt) {
    lines.push('I have attached my payment receipt for verification.')
    lines.push('')
    lines.push('Please confirm my payment and proceed with my order.')
  } else {
    lines.push('Please confirm availability and payment details.')
  }
  lines.push('')
  lines.push('Thank you.')
  return lines.join('\n')
}

export function buildWhatsAppUrl(phone: string, message: string) {
  const digits = phone.replace(/[^\d]/g, '')
  return `https://wa.me/${digits}?text=${encodeURIComponent(message)}`
}
