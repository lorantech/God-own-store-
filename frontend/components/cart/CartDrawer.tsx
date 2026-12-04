'use client'

import Link from 'next/link'
import { useEffect } from 'react'
import { useCart } from '@/context/CartContext'
import { FaTimes } from 'react-icons/fa'
import { formatPrice } from '@/lib/utils'
import CartItem from './CartItem'
import { AnimatePresence, motion, useMotionValue, useReducedMotion, useSpring, useTransform } from 'framer-motion'
import { slideInRight } from '@/lib/animations'

export default function CartDrawer() {
  const { items, isOpen, setIsOpen, subtotal, clearCart } = useCart()
  const prefersReduced = useReducedMotion()
  const totalMotion = useMotionValue(subtotal)
  const totalSpring = useSpring(totalMotion, { stiffness: 120, damping: 20 })
  const totalDisplay = useTransform(totalSpring, (v: number) => formatPrice(Math.round(v)))

  useEffect(() => { totalMotion.set(subtotal) }, [subtotal, totalMotion])

  return (
    <AnimatePresence>
      {isOpen && (
        <>
          <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="fixed inset-0 bg-black/60 z-50" onClick={() => setIsOpen(false)} />
          <motion.aside variants={prefersReduced ? {} : slideInRight} initial="hidden" animate="visible" exit="exit" className="fixed right-0 top-0 h-full w-full max-w-md bg-secondary border-l border-gold/20 z-50 flex flex-col">
            <div className="p-6 border-b border-gold/20 flex items-center justify-between">
              <div>
                <p className="font-cinzel text-[10px] tracking-[0.25em] uppercase text-gold mb-1">God&apos;s Own Store</p>
                <h2 className="font-cormorant text-2xl text-textPrimary">Your Shopping Bag</h2>
              </div>
              <motion.button onClick={() => setIsOpen(false)} className="text-textPrimary hover:text-gold" whileHover={prefersReduced ? {} : { rotate: 90 }} transition={{ duration: 0.2 }} aria-label="Close cart">
                <FaTimes size={24} />
              </motion.button>
            </div>

            <div className="flex-1 overflow-y-auto p-6">
              {items.length === 0 ? (
                <div className="text-center mt-10">
                  <p className="font-cormorant text-3xl text-textPrimary mb-3">Your shopping bag is waiting</p>
                  <p className="text-textSecondary mb-6">Discover something special for your collection.</p>
                  <Link href="/shop" onClick={() => setIsOpen(false)} className="inline-flex items-center justify-center px-8 py-3 font-cinzel text-xs tracking-widest uppercase bg-gold text-buttonText hover:bg-gold-light transition-colors">Shop Now</Link>
                </div>
              ) : (
                <motion.div className="space-y-4" variants={prefersReduced ? {} : { visible: { transition: { staggerChildren: 0.06 } } }} initial="hidden" animate="visible">
                  <AnimatePresence initial={false}>
                    {items.map((item) => (<CartItem key={item.key} item={item} />))}
                  </AnimatePresence>
                </motion.div>
              )}
            </div>

            {items.length > 0 && (
              <div className="p-6 border-t border-gold/20 space-y-3">
                <div className="flex justify-between">
                  <span className="font-cinzel text-xs tracking-widest uppercase text-textSecondary">Subtotal</span>
                  <motion.span className="text-textPrimary text-lg">{totalDisplay}</motion.span>
                </div>
                <p className="text-textSecondary text-xs">Delivery and final total are confirmed at checkout.</p>
                <Link href="/checkout" onClick={() => setIsOpen(false)} className="block w-full bg-gold text-buttonText py-3 font-cinzel text-xs tracking-widest uppercase hover:bg-gold-light transition-colors text-center">Proceed to Checkout</Link>
                <Link href="/cart" onClick={() => setIsOpen(false)} className="block w-full border border-gold/30 text-textPrimary py-3 font-cinzel text-xs tracking-widest uppercase hover:border-gold hover:text-gold transition-colors text-center">View Shopping Bag</Link>
                <button onClick={clearCart} className="w-full text-textSecondary text-sm hover:text-gold transition-colors">Clear Bag</button>
              </div>
            )}
          </motion.aside>
        </>
      )}
    </AnimatePresence>
  )
}
