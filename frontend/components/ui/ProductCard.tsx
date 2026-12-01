'use client'

import { useRef, useState } from 'react'
import Image from 'next/image'
import Link from 'next/link'
import { Product } from '@/types'
import { formatPrice } from '@/lib/utils'
import { useCart } from '@/context/CartContext'
import { useShopUI } from '@/context/ShopUIContext'
import { api } from '@/lib/api'
import { demoProducts } from '@/lib/categoryCatalog'
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion'
import { scaleIn } from '@/lib/animations'
import toast from 'react-hot-toast'
import { FaCheck, FaEye, FaHeart } from 'react-icons/fa'
import { FiShuffle } from 'react-icons/fi'

interface ProductCardProps {
  product: Product
}

function normalizeGroup(p: Product) {
  return p.variantGroup || `${p.category}::${p.name.replace(/\s*\([^)]*\)\s*$/, '').trim()}`
}

export default function ProductCard({ product }: ProductCardProps) {
  const { addToCart } = useCart()
  const { openQuickView, toggleWishlist, isWishlisted, toggleCompare, isCompared, openVariantPicker } = useShopUI()
  const prefersReduced = useReducedMotion()
  const cardRef = useRef<HTMLDivElement>(null)
  const [loadingOptions, setLoadingOptions] = useState(false)
  const [variantOpen, setVariantOpen] = useState(false)
  const [variants, setVariants] = useState<Product[]>([])
  const [selectedId, setSelectedId] = useState(product._id)

  const handleQuickAdd = (e: React.MouseEvent) => {
    e.preventDefault()
    e.stopPropagation()
    addToCart(product)
    toast.success('Added to cart')
  }
  const act = (e: React.MouseEvent, fn: () => void) => {
    e.preventDefault()
    e.stopPropagation()
    fn()
  }

  const loadVariants = async (): Promise<Product[]> => {
    let result: Product[] = []
    if (product._id.startsWith('demo-')) {
      const group = normalizeGroup(product)
      result = demoProducts.filter((x) => x.category === product.category && normalizeGroup(x) === group)
    } else {
      try {
        const group = product.variantGroup || ''
        const qs = new URLSearchParams({ category: product.category })
        if (group) qs.set('group', group)
        const data = await api.get(`/api/products?${qs.toString()}`)
        if (Array.isArray(data)) result = group ? data : data.filter((x: Product) => normalizeGroup(x) === normalizeGroup(product))
      } catch {}
      if (result.length <= 1) {
        const group = normalizeGroup(product)
        const local = demoProducts.filter((x) => x.category === product.category && normalizeGroup(x) === group)
        if (local.length > 1) result = local
      }
    }
    const ordered = [...(result.length ? result : [product])].sort((a, b) => {
      const ap = a.isPrimary === false ? 1 : 0
      const bp = b.isPrimary === false ? 1 : 0
      if (ap !== bp) return ap - bp
      return (a.variantOrder ?? 0) - (b.variantOrder ?? 0)
    })
    return ordered
  }

  const handleSelectOptions = async (e: React.MouseEvent) => {
    e.preventDefault()
    e.stopPropagation()
    if (variantOpen) {
      setVariantOpen(false)
      return
    }
    setLoadingOptions(true)
    try {
      const list = await loadVariants()
      setVariants(list)
      setSelectedId(product._id)
      setVariantOpen(true)
    } finally {
      setLoadingOptions(false)
    }
  }

  const handlePickVariant = (e: React.MouseEvent, v: Product) => {
    e.preventDefault()
    e.stopPropagation()
    setSelectedId(v._id)
    setLoadingOptions(true)
    loadVariants().then((list) => {
      openVariantPicker(v, list, cardRef.current?.getBoundingClientRect())
      setVariantOpen(false)
    }).finally(() => setLoadingOptions(false))
  }

  const wished = isWishlisted(product._id)
  const compared = isCompared(product._id)

  return (
    <motion.div
      ref={cardRef}
      variants={prefersReduced ? {} : scaleIn}
      whileHover={prefersReduced ? {} : { y: -6 }}
      transition={{ duration: 0.3 }}
      className="group relative overflow-hidden bg-surface border border-gold/20"
    >
      <div className="relative aspect-[3/4] overflow-hidden">
        <Link href={`/product/${product._id}`} className="absolute inset-0 z-[1]" aria-label={product.name}>
          {product.images[0] ? (
            <>
              <Image
                src={product.images[0]}
                alt={product.name}
                fill
                className={`object-cover transition-all duration-500 ${variantOpen ? 'scale-[1.03]' : 'group-hover:opacity-0 group-hover:scale-105'}`}
              />
              <Image
                src={product.images[1] || product.images[0]}
                alt={product.name}
                fill
                className={`object-cover absolute inset-0 transition-all duration-500 ${variantOpen ? 'opacity-0' : `opacity-0 group-hover:opacity-100 ${product.images[1] ? 'scale-105 group-hover:scale-100' : 'scale-110 group-hover:scale-105'}`}`}
              />
            </>
          ) : (
            <div className="w-full h-full bg-secondary flex items-center justify-center">
              <span className="text-gold text-4xl font-cormorant">GO</span>
            </div>
          )}
        </Link>

        <div className={`absolute right-2 top-2 z-[5] flex flex-col gap-2 transition-all duration-300 ${variantOpen ? 'opacity-0 pointer-events-none translate-x-2' : 'opacity-0 translate-x-2 group-hover:opacity-100 group-hover:translate-x-0'}`}>
          <button
            onClick={(e) => act(e, () => openQuickView(product))}
            className="w-9 h-9 bg-primary/90 border border-gold/20 text-textPrimary hover:text-gold hover:border-gold flex items-center justify-center transition-colors"
            aria-label="Quick view"
            title="Quick view"
          >
            <FaEye size={14} />
          </button>
          <button
            onClick={(e) => act(e, () => { toggleWishlist(product); toast.success(wished ? 'Removed from wishlist' : 'Added to wishlist') })}
            className={`w-9 h-9 bg-primary/90 border flex items-center justify-center transition-colors ${wished ? 'border-gold text-gold' : 'border-gold/20 text-textPrimary hover:text-gold hover:border-gold'}`}
            aria-label="Wishlist"
            title="Wishlist"
          >
            <FaHeart size={14} />
          </button>
          <button
            onClick={(e) => act(e, () => { toggleCompare(product); toast.success(compared ? 'Removed from compare' : 'Added to compare') })}
            className={`w-9 h-9 bg-primary/90 border flex items-center justify-center transition-colors ${compared ? 'border-gold text-gold' : 'border-gold/20 text-textPrimary hover:text-gold hover:border-gold'}`}
            aria-label="Compare"
            title="Compare"
          >
            <FiShuffle size={14} />
          </button>
        </div>

        <div className={`absolute bottom-0 left-0 right-0 z-[5] bg-primary/90 backdrop-blur-sm py-3 text-center transition-transform duration-300 ${variantOpen ? 'translate-y-full' : 'translate-y-full group-hover:translate-y-0'}`}>
          <button
            onClick={handleQuickAdd}
            className="text-gold text-xs tracking-[0.2em] uppercase font-jost hover:text-gold-light transition-colors"
          >
            Quick Add
          </button>
        </div>

        <AnimatePresence>
          {variantOpen && (
            <motion.div
              initial={prefersReduced ? { opacity: 0 } : { opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.25 }}
              className="absolute inset-0 z-[10] bg-primary/55 backdrop-blur-[2px]"
              onClick={(e) => { e.preventDefault(); e.stopPropagation(); setVariantOpen(false); }}
            >
              <motion.div
                initial={prefersReduced ? { opacity: 1 } : { opacity: 0, y: 24 }}
                animate={{ opacity: 1, y: 0 }}
                exit={prefersReduced ? { opacity: 0 } : { opacity: 0, y: 20 }}
                transition={{ duration: 0.35, ease: [0.22, 1, 0.36, 1] }}
                className="absolute inset-x-0 bottom-0 max-h-full bg-[#F8F4EC]/96 border-t border-[#C9A84C]/35 shadow-[0_-12px_40px_rgba(0,0,0,0.25)]"
                onClick={(e) => { e.preventDefault(); e.stopPropagation(); }}
              >
                <div className="flex items-center justify-between gap-2 px-3 py-2 border-b border-[#C9A84C]/15">
                  <div className="min-w-0">
                    <p className="font-cinzel text-[8px] tracking-[0.22em] uppercase text-[#8B6914]">Select Option</p>
                    <p className="font-cormorant text-sm text-[#1A1A1A] truncate">{product.name.replace(/\s*\([^)]*\)\s*$/, '')}</p>
                  </div>
                  <span className="text-[10px] font-jost text-[#6B6254] shrink-0">{variants.length} option{variants.length === 1 ? '' : 's'}</span>
                </div>
                <motion.div
                  initial="hidden"
                  animate="visible"
                  exit="hidden"
                  variants={{ visible: { transition: { staggerChildren: prefersReduced ? 0 : 0.035 } }, hidden: {} }}
                  className="grid gap-2 p-2.5 overflow-y-auto max-h-[calc(100%-44px)]"
                  style={{ gridTemplateColumns: 'repeat(auto-fill, minmax(92px, 1fr))' }}
                >
                  {variants.map((v) => {
                    const active = v._id === selectedId
                    return (
                      <motion.button
                        key={v._id}
                        type="button"
                        variants={prefersReduced ? {} : { hidden: { opacity: 0, y: 10, scale: 0.98 }, visible: { opacity: 1, y: 0, scale: 1 } }}
                        transition={{ duration: 0.28, ease: [0.22, 1, 0.36, 1] }}
                        onClick={(e) => handlePickVariant(e, v)}
                        className={`relative text-left border overflow-hidden transition-all duration-200 ${active ? 'border-[#C9A84C] ring-1 ring-[#C9A84C]/35 bg-white shadow-sm' : 'border-[#D8CDB8] bg-white/80 hover:border-[#C9A84C]/70 hover:bg-white'}`}
                      >
                        <div className="relative aspect-square bg-[#EFE7D8]">
                          {v.images?.[0] ? (
                            <Image src={v.images[0]} alt={v.color || v.name} fill className="object-cover" sizes="140px" />
                          ) : (
                            <div className="absolute inset-0 flex items-center justify-center font-cormorant text-2xl text-[#C9A84C]">GO</div>
                          )}
                          {active && (
                            <span className="absolute top-1 right-1 w-5 h-5 bg-[#C9A84C] text-[#1A1A1A] flex items-center justify-center">
                              <FaCheck size={9} />
                            </span>
                          )}
                        </div>
                        <div className="px-2 py-1.5">
                          <p className={`font-jost text-[11px] leading-tight truncate ${active ? 'text-[#1A1A1A]' : 'text-[#3D372F]'}`}>{v.color || (v.isPrimary === false ? 'Option' : 'Primary')}</p>
                          <p className="font-jost text-[10px] text-[#8B6914] mt-0.5">{formatPrice(v.discountPrice ?? v.price)}</p>
                        </div>
                      </motion.button>
                    )
                  })}
                </motion.div>
              </motion.div>
            </motion.div>
          )}
        </AnimatePresence>
      </div>

      <div className="p-4">
        <p className="font-cinzel text-[10px] tracking-widest uppercase text-gold mb-2">{product.category}</p>
        <Link href={`/product/${product._id}`}>
          <h3 className="font-cormorant text-lg text-textPrimary mb-1 hover:text-gold transition-colors">{product.name}</h3>
        </Link>
        {product.color && <p className="font-jost text-xs text-textSecondary mb-1">Color: {product.color}</p>}
        <p className="font-jost text-gold text-sm mb-3">
          {formatPrice(product.discountPrice ?? product.price)}
          {product.discountPrice ? <span className="ml-2 text-textSecondary text-xs line-through">{formatPrice(product.price)}</span> : null}
        </p>
        <button
          type="button"
          onClick={handleSelectOptions}
          disabled={loadingOptions}
          className="font-cinzel text-[10px] tracking-[0.22em] uppercase text-textSecondary hover:text-gold border-b border-gold/30 hover:border-gold transition-colors disabled:opacity-60"
        >
          {loadingOptions ? 'Loading…' : variantOpen ? 'Close Options' : 'Select Options'}
        </button>
      </div>
    </motion.div>
  )
}
