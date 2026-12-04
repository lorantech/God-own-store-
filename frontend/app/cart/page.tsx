'use client'

import Image from 'next/image'
import Link from 'next/link'
import { useEffect, useState } from 'react'
import { motion, useReducedMotion } from 'framer-motion'
import { FaTrash, FaArrowLeft, FaShoppingBag } from 'react-icons/fa'
import { useCart } from '@/context/CartContext'
import { formatPrice } from '@/lib/utils'
import { api } from '@/lib/api'
import { Settings } from '@/types'

export default function CartPage() {
  const { items, subtotal, updateQuantity, removeFromCart, clearCart } = useCart()
  const prefersReduced = useReducedMotion()
  const [deliveryFee, setDeliveryFee] = useState<number | null>(null)

  useEffect(() => {
    api.get('/api/settings').then((s: Settings) => {
      const fee = Number(s?.deliveryFee || 0)
      setDeliveryFee(Number.isFinite(fee) && fee >= 0 ? fee : 0)
    }).catch(() => setDeliveryFee(null))
  }, [])

  const discount = 0
  const total = subtotal - discount + (deliveryFee || 0)

  return (
    <div className="min-h-screen bg-primary py-14 md:py-20 px-4">
      <div className="max-w-7xl mx-auto">
        <div className="flex flex-col md:flex-row md:items-end md:justify-between gap-6 mb-10 border-b border-gold/15 pb-8">
          <div>
            <p className="font-cinzel text-[10px] tracking-[0.35em] uppercase text-gold mb-3">GOD&apos;S OWN STORE</p>
            <div className="flex items-center gap-3">
              <FaShoppingBag className="text-gold" size={22} />
              <h1 className="font-cormorant text-4xl md:text-6xl text-textPrimary">Your Shopping Bag</h1>
            </div>
            <p className="text-textSecondary mt-3 font-jost">{items.length} {items.length === 1 ? 'piece' : 'pieces'} selected for your order</p>
          </div>
          <Link href="/shop" className="inline-flex items-center gap-2 text-textSecondary hover:text-gold font-cinzel text-xs tracking-widest uppercase transition-colors">
            <FaArrowLeft size={12} /> Continue Shopping
          </Link>
        </div>

        {items.length === 0 ? (
          <div className="bg-surface border border-gold/20 px-6 py-16 md:py-24 text-center max-w-3xl mx-auto">
            <div className="w-20 h-20 mx-auto border border-gold/30 rounded-full flex items-center justify-center mb-6">
              <FaShoppingBag className="text-gold" size={28} />
            </div>
            <p className="font-cormorant text-4xl md:text-5xl text-textPrimary mb-4">Your shopping bag is waiting for something special.</p>
            <p className="text-textSecondary max-w-md mx-auto mb-8">Explore our curated jewellery collection and find the piece that speaks to you.</p>
            <Link href="/shop" className="inline-flex items-center justify-center px-10 py-4 bg-gold text-buttonText font-cinzel text-xs tracking-widest uppercase hover:bg-gold-light transition-colors">
              Continue Shopping
            </Link>
          </div>
        ) : (
          <div className="grid grid-cols-1 lg:grid-cols-[minmax(0,1.7fr)_minmax(320px,0.9fr)] gap-8 items-start">
            <div className="bg-surface border border-gold/20">
              <div className="hidden md:grid grid-cols-[120px_minmax(0,1fr)_140px_120px_40px] gap-4 px-6 py-4 border-b border-gold/15 font-cinzel text-[10px] tracking-widest uppercase text-textSecondary">
                <span>Product</span>
                <span>Details</span>
                <span className="text-center">Quantity</span>
                <span className="text-right">Subtotal</span>
                <span />
              </div>
              <div className="divide-y divide-gold/10">
                {items.map((item) => {
                  const unit = item.product.discountPrice ?? item.product.price
                  const line = unit * item.quantity
                  return (
                    <motion.div key={item.key} layout initial={prefersReduced ? false : { opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} className="p-5 md:p-6 grid grid-cols-[96px_minmax(0,1fr)] md:grid-cols-[120px_minmax(0,1fr)_140px_120px_40px] gap-4 md:gap-5 items-center">
                      <Link href={`/product/${item.product._id}`} className="relative w-24 h-28 md:w-[120px] md:h-[140px] bg-secondary border border-gold/10 overflow-hidden">
                        {item.product.images?.[0] ? (
                          <Image src={item.product.images[0]} alt={item.product.name} fill className="object-cover" />
                        ) : (
                          <div className="w-full h-full flex items-center justify-center text-gold font-cormorant text-2xl">GO</div>
                        )}
                      </Link>
                      <div className="min-w-0">
                        <p className="font-cinzel text-[10px] tracking-widest uppercase text-gold mb-2">{item.product.category}</p>
                        <Link href={`/product/${item.product._id}`} className="font-cormorant text-2xl text-textPrimary hover:text-gold transition-colors leading-tight block">
                          {item.product.name}
                        </Link>
                        {(item.selectedColor || item.selectedSize) && (
                          <p className="text-textSecondary text-sm mt-2">
                            {[item.selectedColor ? `Color: ${item.selectedColor}` : null, item.selectedSize ? `Size: ${item.selectedSize}` : null].filter(Boolean).join(' · ')}
                          </p>
                        )}
                        <p className="text-textSecondary text-sm mt-2">{formatPrice(unit)}</p>
                        <button onClick={() => removeFromCart(item.key)} className="md:hidden mt-3 inline-flex items-center gap-2 text-xs text-textSecondary hover:text-red-400 transition-colors">
                          <FaTrash size={12} /> Remove
                        </button>
                      </div>
                      <div className="col-span-2 md:col-span-1 flex items-center justify-between md:justify-center gap-4">
                        <span className="md:hidden font-cinzel text-[10px] tracking-widest uppercase text-textSecondary">Qty</span>
                        <div className="flex items-center border border-gold/30 bg-primary/40">
                          <button type="button" onClick={() => updateQuantity(item.key, item.quantity - 1)} className="px-3 py-2 text-textSecondary hover:text-gold" aria-label={`Decrease quantity for ${item.product.name}`}>-</button>
                          <span className="px-3 font-jost text-sm text-textPrimary min-w-[2.25rem] text-center">{item.quantity}</span>
                          <button type="button" onClick={() => updateQuantity(item.key, item.quantity + 1)} className="px-3 py-2 text-textSecondary hover:text-gold" aria-label={`Increase quantity for ${item.product.name}`}>+</button>
                        </div>
                      </div>
                      <div className="col-span-2 md:col-span-1 flex items-center justify-between md:justify-end gap-4">
                        <span className="md:hidden font-cinzel text-[10px] tracking-widest uppercase text-textSecondary">Subtotal</span>
                        <p className="text-gold font-jost">{formatPrice(line)}</p>
                      </div>
                      <div className="hidden md:flex justify-end">
                        <button onClick={() => removeFromCart(item.key)} className="text-textSecondary hover:text-red-400 transition-colors" aria-label={`Remove ${item.product.name}`}>
                          <FaTrash size={14} />
                        </button>
                      </div>
                    </motion.div>
                  )
                })}
              </div>
              <div className="p-5 md:p-6 border-t border-gold/15 flex flex-wrap justify-between gap-4">
                <Link href="/shop" className="inline-flex items-center gap-2 text-textSecondary hover:text-gold font-cinzel text-xs tracking-widest uppercase transition-colors">
                  <FaArrowLeft size={12} /> Continue Shopping
                </Link>
                <button onClick={clearCart} className="text-textSecondary hover:text-red-400 font-cinzel text-xs tracking-widest uppercase transition-colors">Clear Bag</button>
              </div>
            </div>

            <div className="bg-surface border border-gold/20 p-6 md:p-7 lg:sticky lg:top-28">
              <p className="font-cinzel text-[10px] tracking-[0.3em] uppercase text-gold mb-2">Order Summary</p>
              <h2 className="font-cormorant text-3xl text-textPrimary mb-6">Your Total</h2>
              <div className="space-y-3 text-sm border-b border-gold/15 pb-5 mb-5">
                <div className="flex justify-between text-textSecondary"><span>Subtotal</span><span>{formatPrice(subtotal)}</span></div>
                <div className="flex justify-between text-textSecondary"><span>Discount</span><span>{discount > 0 ? `- ${formatPrice(discount)}` : formatPrice(0)}</span></div>
                <div className="flex justify-between text-textSecondary"><span>Delivery</span><span className="text-right">{deliveryFee === null ? 'Calculated at checkout' : formatPrice(deliveryFee)}</span></div>
              </div>
              <div className="flex justify-between items-end gap-4 mb-6">
                <span className="font-cinzel text-xs tracking-widest uppercase text-textSecondary">Total</span>
                <span className="font-cormorant text-3xl text-gold">{formatPrice(total)}</span>
              </div>
              <Link href="/checkout" className="block w-full bg-gold text-buttonText py-4 font-cinzel text-xs tracking-widest uppercase hover:bg-gold-light transition-colors text-center">
                Proceed to Checkout
              </Link>
              <p className="text-textSecondary text-xs mt-4 leading-relaxed">Secure checkout. Final total is validated on the server before payment.</p>
            </div>
          </div>
        )}
      </div>
    </div>
  )
}
