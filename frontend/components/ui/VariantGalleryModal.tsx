'use client'

import { useEffect, useMemo, useState } from 'react'
import Image from 'next/image'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion'
import { FaMinus, FaPlus, FaTimes } from 'react-icons/fa'
import toast from 'react-hot-toast'
import { Product } from '@/types'
import { api } from '@/lib/api'
import { formatPrice } from '@/lib/utils'
import { demoProducts } from '@/lib/categoryCatalog'
import { useCart } from '@/context/CartContext'
import { useShopUI } from '@/context/ShopUIContext'

function normalizeGroup(p: Product) {
  return p.variantGroup || `${p.category}::${p.name.replace(/\s*\([^)]*\)\s*$/, '').trim()}`
}

function localVariants(product: Product) {
  const group = normalizeGroup(product)
  return demoProducts.filter((x) => x.category === product.category && normalizeGroup(x) === group)
}

export default function VariantGalleryModal() {
  const { variantPicker, closeVariantPicker } = useShopUI()
  const { addToCart } = useCart()
  const router = useRouter()
  const prefersReduced = useReducedMotion()
  const [variants, setVariants] = useState<Product[]>([])
  const [selectedId, setSelectedId] = useState('')
  const [qty, setQty] = useState(1)
  const [loading, setLoading] = useState(false)

  const product = variantPicker?.product
  const open = !!variantPicker

  useEffect(() => {
    if (!open || !product) return
    let alive = true
    setQty(1)
    setSelectedId(product._id)
    const seed = variantPicker.variants?.length ? variantPicker.variants : [product]
    const local = localVariants(product)
    setVariants(local.length > 1 ? local : seed)

    const load = async () => {
      if (product._id.startsWith('demo-')) return
      setLoading(true)
      try {
        const group = product.variantGroup || ''
        const qs = new URLSearchParams({ category: product.category })
        if (group) qs.set('group', group)
        const data = await api.get(`/api/products?${qs.toString()}`)
        if (!alive) return
        if (Array.isArray(data) && data.length) {
          const scoped = group ? data : data.filter((x: Product) => normalizeGroup(x) === normalizeGroup(product))
          if (scoped.length) setVariants(scoped)
        }
      } catch {}
      finally { if (alive) setLoading(false) }
    }
    load()
    return () => { alive = false }
  }, [open, product?._id])

  useEffect(() => {
    if (!open) return
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') closeVariantPicker() }
    const prev = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    window.addEventListener('keydown', onKey)
    return () => { document.body.style.overflow = prev; window.removeEventListener('keydown', onKey) }
  }, [open, closeVariantPicker])

  const selected = useMemo(() => variants.find((v) => v._id === selectedId) || variants[0] || product, [variants, selectedId, product])
  const price = selected ? (selected.discountPrice ?? selected.price) : 0
  const title = (product?.name || '').replace(/\s*\([^)]*\)\s*$/, '')

  const add = (buyNow = false) => {
    if (!selected) return
    if (!selected.inStock) { toast.error('This variant is out of stock.'); return }
    addToCart(selected, { quantity: qty, selectedColor: selected.color, variantId: selected._id, openDrawer: !buyNow })
    if (buyNow) { closeVariantPicker(); router.push('/checkout') }
    else toast.success(`${selected.color || selected.name} added to cart`)
  }

  return (
    <AnimatePresence>
      {open && product && selected && (
        <motion.div className="fixed inset-0 z-[80] flex items-end sm:items-center justify-center" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
          <div className="absolute inset-0 bg-black/70 backdrop-blur-sm" onClick={closeVariantPicker} />
          <motion.div
            role="dialog" aria-modal="true" aria-label="Select product options"
            initial={prefersReduced ? false : { opacity: 0, y: 24, scale: 0.985 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={prefersReduced ? { opacity: 0 } : { opacity: 0, y: 16, scale: 0.985 }}
            transition={{ duration: 0.28, ease: [0.22, 1, 0.36, 1] }}
            className="relative w-full sm:w-[min(1120px,calc(100vw-2rem))] max-h-[92vh] sm:max-h-[88vh] overflow-hidden bg-surface border border-gold/25 shadow-[0_24px_80px_rgba(0,0,0,0.55)]"
            onClick={(e: React.MouseEvent) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-4 px-4 sm:px-6 py-4 border-b border-gold/15 bg-primary/40">
              <div className="min-w-0">
                <p className="font-cinzel text-[10px] tracking-[0.28em] uppercase text-gold">Select Options</p>
                <h2 className="font-cormorant text-2xl sm:text-3xl text-textPrimary truncate">{title}</h2>
                <p className="font-jost text-xs text-textSecondary mt-1">{variants.length} variant{variants.length === 1 ? '' : 's'} available{loading ? ' · updating…' : ''}</p>
              </div>
              <button onClick={closeVariantPicker} className="shrink-0 w-10 h-10 border border-gold/20 text-textSecondary hover:text-gold hover:border-gold/50 flex items-center justify-center transition-colors" aria-label="Close">
                <FaTimes size={14} />
              </button>
            </div>

            <div className="grid lg:grid-cols-[minmax(0,1.05fr)_minmax(0,1fr)] max-h-[calc(92vh-73px)] sm:max-h-[calc(88vh-73px)] overflow-y-auto lg:overflow-hidden">
              <div className="p-4 sm:p-6 border-b lg:border-b-0 lg:border-r border-gold/15 bg-primary/20">
                <div className="relative aspect-[4/5] sm:aspect-square lg:aspect-[4/5] max-h-[52vh] lg:max-h-[calc(88vh-140px)] overflow-hidden bg-secondary border border-gold/15">
                  <AnimatePresence mode="wait">
                    <motion.div key={selected._id} initial={prefersReduced ? false : { opacity: 0, scale: 1.02 }} animate={{ opacity: 1, scale: 1 }} exit={prefersReduced ? { opacity: 0 } : { opacity: 0 }} transition={{ duration: 0.28 }} className="absolute inset-0">
                      {selected.images?.[0] ? (
                        <Image src={selected.images[0]} alt={selected.color || selected.name} fill className="object-cover" sizes="(max-width: 1024px) 100vw, 55vw" priority />
                      ) : (
                        <div className="absolute inset-0 flex items-center justify-center font-cormorant text-5xl text-gold">GO</div>
                      )}
                    </motion.div>
                  </AnimatePresence>
                </div>
                <div className="mt-4 flex flex-col sm:flex-row sm:items-end sm:justify-between gap-4">
                  <div className="min-w-0">
                    <p className="font-cinzel text-[10px] tracking-[0.22em] uppercase text-gold">{selected.category}</p>
                    <p className="font-cormorant text-2xl text-textPrimary truncate">{selected.color || selected.name}</p>
                    <p className="font-jost text-gold text-lg">{formatPrice(price)}{selected.discountPrice ? <span className="ml-2 text-textSecondary text-sm line-through">{formatPrice(selected.price)}</span> : null}</p>
                  </div>
                  <div className="flex items-center border border-gold/30 bg-primary/40 w-fit">
                    <button type="button" onClick={() => setQty((q) => Math.max(1, q - 1))} className="px-3 py-2 text-textSecondary hover:text-gold" aria-label="Decrease quantity"><FaMinus size={11} /></button>
                    <span className="px-3 font-jost text-sm text-textPrimary min-w-[2.25rem] text-center">{qty}</span>
                    <button type="button" onClick={() => setQty((q) => Math.min(99, q + 1))} className="px-3 py-2 text-textSecondary hover:text-gold" aria-label="Increase quantity"><FaPlus size={11} /></button>
                  </div>
                </div>
                <div className="mt-4 flex flex-col sm:flex-row gap-3">
                  <button type="button" onClick={() => add(false)} disabled={!selected.inStock} className="flex-1 bg-gold hover:bg-gold-light text-buttonText font-cinzel text-xs tracking-[0.22em] uppercase py-3.5 transition-colors disabled:opacity-50">{selected.inStock ? 'Add to Cart' : 'Out of Stock'}</button>
                  <button type="button" onClick={() => add(true)} disabled={!selected.inStock} className="flex-1 border border-gold text-gold hover:bg-gold hover:text-buttonText font-cinzel text-xs tracking-[0.22em] uppercase py-3.5 transition-colors disabled:opacity-50">Buy Now</button>
                </div>
                <Link href={`/product/${selected._id}`} onClick={closeVariantPicker} className="mt-3 block text-center text-textSecondary hover:text-gold font-cinzel text-[10px] tracking-widest uppercase transition-colors">View Full Details</Link>
              </div>

              <div className="p-4 sm:p-6 lg:overflow-y-auto">
                <div className="flex items-center justify-between gap-3 mb-4">
                  <p className="font-cinzel text-[10px] tracking-[0.22em] uppercase text-gold">All Variants</p>
                  <p className="font-jost text-xs text-textSecondary">Tap to preview</p>
                </div>
                <motion.div initial="hidden" animate="visible" variants={{ visible: { transition: { staggerChildren: prefersReduced ? 0 : 0.04 } }, hidden: {} }} className="grid gap-3" style={{ gridTemplateColumns: 'repeat(auto-fill, minmax(145px, 1fr))' }}>
                  {variants.map((v) => {
                    const active = v._id === selected._id
                    return (
                      <motion.button key={v._id} type="button" variants={prefersReduced ? {} : { hidden: { opacity: 0, y: 14 }, visible: { opacity: 1, y: 0 } }} transition={{ duration: 0.28, ease: [0.22, 1, 0.36, 1] }} onClick={() => setSelectedId(v._id)} className={`text-left border transition-all duration-250 bg-primary/25 ${active ? 'border-gold ring-1 ring-gold/40 shadow-[0_0_0_1px_rgba(201,168,76,0.15)]' : 'border-gold/15 hover:border-gold/45 hover:bg-primary/40'}`}>
                        <div className="relative aspect-square bg-secondary overflow-hidden">
                          {v.images?.[0] ? <Image src={v.images[0]} alt={v.color || v.name} fill className={`object-cover transition-transform duration-500 ${active ? 'scale-[1.02]' : 'hover:scale-[1.03]'}`} sizes="180px" /> : <div className="absolute inset-0 flex items-center justify-center font-cormorant text-2xl text-gold">GO</div>}
                          <span className={`absolute top-2 left-2 px-1.5 py-0.5 text-[8px] font-cinzel tracking-[0.16em] uppercase border ${active ? 'bg-gold text-buttonText border-gold' : 'bg-primary/75 text-textPrimary border-gold/20'}`}>{v.isPrimary === false ? 'Option' : 'Primary'}</span>
                        </div>
                        <div className="p-2.5">
                          <p className={`font-jost text-sm truncate ${active ? 'text-gold' : 'text-textPrimary'}`}>{v.color || (v.isPrimary === false ? 'Variant' : 'Primary')}</p>
                          <p className="font-jost text-xs text-textSecondary mt-0.5">{formatPrice(v.discountPrice ?? v.price)}</p>
                        </div>
                      </motion.button>
                    )
                  })}
                </motion.div>
              </div>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  )
}
