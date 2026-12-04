'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { Product } from '@/types'
import { useCart, AddToCartOptions } from '@/context/CartContext'
import toast from 'react-hot-toast'

type Props = {
  product: Product
  className?: string
  quantity?: number
  selectedColor?: string
  selectedSize?: string
  disabled?: boolean
  label?: string
}

export default function AddToCartButton({ product, className = '', quantity = 1, selectedColor, selectedSize, disabled, label = 'Add to Cart' }: Props) {
  const { addToCart } = useCart()
  const [busy, setBusy] = useState(false)

  const onClick = () => {
    if (disabled || busy) return
    if (!product.inStock) {
      toast.error('This product is currently out of stock.')
      return
    }
    const needsColor = Boolean((product.color || '').trim()) && !selectedColor && !product.color
    // For this catalog, color is represented by the selected product/variant.
    setBusy(true)
    const opts: AddToCartOptions = { quantity, selectedColor: selectedColor || product.color, selectedSize, variantId: product._id, openDrawer: true }
    addToCart(product, opts)
    toast.success('Added to cart')
    setTimeout(() => setBusy(false), 250)
  }

  return (
    <button type="button" onClick={onClick} disabled={disabled || busy || !product.inStock} className={className}>
      {!product.inStock ? 'Out of Stock' : busy ? 'Adding...' : label}
    </button>
  )
}

export function BuyNowButton({ product, className = '', quantity = 1, selectedColor, selectedSize, disabled, label = 'Buy Now' }: Props) {
  const { addToCart } = useCart()
  const router = useRouter()
  const [busy, setBusy] = useState(false)

  const onClick = () => {
    if (disabled || busy) return
    if (!product.inStock) {
      toast.error('This product is currently out of stock.')
      return
    }
    setBusy(true)
    addToCart(product, { quantity, selectedColor: selectedColor || product.color, selectedSize, variantId: product._id, openDrawer: false })
    router.push('/checkout')
  }

  return (
    <button type="button" onClick={onClick} disabled={disabled || busy || !product.inStock} className={className}>
      {!product.inStock ? 'Out of Stock' : busy ? 'Processing...' : label}
    </button>
  )
}
