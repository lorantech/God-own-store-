'use client'

import Image from 'next/image'
import Link from 'next/link'
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion'
import { FaHeart, FaTimes } from 'react-icons/fa'
import { FiShuffle } from 'react-icons/fi'
import { useShopUI } from '@/context/ShopUIContext'
import { useCart } from '@/context/CartContext'
import { formatPrice } from '@/lib/utils'
import toast from 'react-hot-toast'
import { useRouter } from 'next/navigation'

export default function QuickViewModal() {
  const { quickView, closeQuickView, toggleWishlist, isWishlisted, toggleCompare, isCompared } = useShopUI()
  const { addToCart } = useCart()
  const prefersReduced = useReducedMotion()
  const router = useRouter()
  const p = quickView

  const add = (buyNow = false) => {
    if (!p) return
    if (!p.inStock) { toast.error('This product is out of stock.'); return }
    addToCart(p, { quantity: 1, selectedColor: p.color, variantId: p._id, openDrawer: !buyNow })
    if (buyNow) { closeQuickView(); router.push('/checkout') }
    else toast.success('Added to cart')
  }

  return (
    <AnimatePresence>
      {p && (
        <>
          <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="fixed inset-0 bg-black/70 z-[60]" onClick={closeQuickView} />
          <motion.div
            initial={prefersReduced ? false : { opacity: 0, y: 24, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={prefersReduced ? { opacity: 0 } : { opacity: 0, y: 16, scale: 0.98 }}
            transition={{ duration: 0.3, ease: [0.25, 0.1, 0.25, 1] }}
            className="fixed left-1/2 top-1/2 z-[61] w-[calc(100%-1rem)] sm:w-[min(960px,calc(100%-2rem))] -translate-x-1/2 -translate-y-1/2 bg-surface border border-gold/20 max-h-[calc(100vh-1rem)] sm:max-h-[90vh] overflow-y-auto overflow-x-hidden"
            role="dialog" aria-modal="true"
          >
            <button onClick={closeQuickView} className="absolute right-3 top-3 sm:right-4 sm:top-4 text-textSecondary hover:text-gold z-10 w-9 h-9 flex items-center justify-center bg-primary/70 border border-gold/20" aria-label="Close quick view"><FaTimes size={16} /></button>
            <div className="grid grid-cols-1 md:grid-cols-2">
              <div className="relative min-h-[240px] sm:min-h-[340px] md:min-h-full bg-secondary">
                {p.images?.[0] ? <Image src={p.images[0]} alt={p.name} fill sizes="(max-width: 768px) 100vw, 50vw" className="object-contain p-3 sm:p-4" /> : <div className="w-full h-full min-h-[240px] flex items-center justify-center text-gold font-cormorant text-5xl">GO</div>}
              </div>
              <div className="p-4 sm:p-6 md:p-8">
                <p className="font-cinzel text-[10px] tracking-widest uppercase text-gold mb-2 pr-10">{p.category}</p>
                <h3 className="font-cormorant text-2xl sm:text-3xl text-textPrimary mb-3 leading-tight">{p.name}</h3>
                {p.color && <p className="font-jost text-sm text-textSecondary mb-2">Color: {p.color}</p>}
                <p className="font-jost text-gold text-xl mb-4">{formatPrice(p.discountPrice ?? p.price)}</p>
                <p className="text-textSecondary text-sm leading-relaxed mb-6 line-clamp-5">{p.description}</p>
                <div className="flex flex-col sm:flex-row sm:flex-wrap gap-3 mb-4">
                  <button onClick={() => add(false)} disabled={!p.inStock} className="bg-gold text-buttonText px-6 py-3 font-cinzel text-xs tracking-widest uppercase hover:bg-gold-light transition-colors disabled:opacity-50 w-full sm:w-auto">{p.inStock ? 'Add to Cart' : 'Out of Stock'}</button>
                  <button onClick={() => add(true)} disabled={!p.inStock} className="border border-gold text-gold px-6 py-3 font-cinzel text-xs tracking-widest uppercase hover:bg-gold hover:text-buttonText transition-colors disabled:opacity-50 w-full sm:w-auto">Buy Now</button>
                  <Link href={`/product/${p._id}`} onClick={closeQuickView} className="border border-gold/40 text-textPrimary px-6 py-3 font-cinzel text-xs tracking-widest uppercase hover:border-gold hover:text-gold transition-colors text-center w-full sm:w-auto">View Details</Link>
                </div>
                <div className="flex flex-wrap items-center gap-4 text-sm">
                  <button onClick={() => { toggleWishlist(p); toast.success(isWishlisted(p._id) ? 'Removed from wishlist' : 'Added to wishlist') }} className={`inline-flex items-center gap-2 ${isWishlisted(p._id) ? 'text-gold' : 'text-textSecondary hover:text-gold'} transition-colors`}><FaHeart /> Wishlist</button>
                  <button onClick={() => { toggleCompare(p); toast.success(isCompared(p._id) ? 'Removed from compare' : 'Added to compare') }} className={`inline-flex items-center gap-2 ${isCompared(p._id) ? 'text-gold' : 'text-textSecondary hover:text-gold'} transition-colors`}><FiShuffle /> Compare</button>
                </div>
              </div>
            </div>
          </motion.div>
        </>
      )}
    </AnimatePresence>
  )
}
