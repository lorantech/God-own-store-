'use client'

import { useRef, useState } from 'react'
import Image from 'next/image'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { Product } from '@/types'
import { formatPrice } from '@/lib/utils'
import { useCart } from '@/context/CartContext'
import { useShopUI } from '@/context/ShopUIContext'
import { api } from '@/lib/api'
import { demoProducts } from '@/lib/categoryCatalog'
import { motion, useReducedMotion } from 'framer-motion'
import { scaleIn } from '@/lib/animations'
import toast from 'react-hot-toast'
import { FaEye, FaHeart } from 'react-icons/fa'
import { FiShuffle } from 'react-icons/fi'

interface ProductCardProps {
  product: Product
}

function normalizeGroup(p: Product) {
  return p.variantGroup || `${p.category}::${p.name.replace(/\s*\([^)]*\)\s*$/, '').trim()}`
}

export default function ProductCard({ product }: ProductCardProps) {
  const { addToCart } = useCart()
  const { openQuickView, toggleWishlist, isWishlisted, toggleCompare, isCompared, openVariantPicker, openImageViewer } = useShopUI()
  const prefersReduced = useReducedMotion()
  const router = useRouter()
  const cardRef = useRef<HTMLDivElement>(null)
  const [loadingOptions, setLoadingOptions] = useState(false)
  const [imgBroken, setImgBroken] = useState(false)

  const handleQuickAdd = (e: React.MouseEvent) => {
    e.preventDefault()
    e.stopPropagation()
    if (!product.inStock) { toast.error('This product is out of stock.'); return }
    addToCart(product, { quantity: 1, selectedColor: product.color, variantId: product._id, openDrawer: true })
    toast.success('Added to cart')
  }

  const handleBuyNow = (e: React.MouseEvent) => {
    e.preventDefault()
    e.stopPropagation()
    if (!product.inStock) { toast.error('This product is out of stock.'); return }
    addToCart(product, { quantity: 1, selectedColor: product.color, variantId: product._id, openDrawer: false })
    router.push('/checkout')
  }

  const act = (e: React.MouseEvent, fn: () => void) => {
    e.preventDefault()
    e.stopPropagation()
    fn()
  }

  const handleImageOpen = (e: React.MouseEvent) => {
    e.preventDefault()
    e.stopPropagation()
    const images = (product.images || []).filter(Boolean)
    if (!images.length) return
    openImageViewer(images, 0, `${product.name}${product.color ? ` (${product.color})` : ''}`)
  }

  const handleSelectOptions = async (e: React.MouseEvent) => {
    e.preventDefault()
    e.stopPropagation()
    setLoadingOptions(true)
    try {
      let variants: Product[] = []
      if (product._id.startsWith('demo-')) {
        const group = normalizeGroup(product)
        variants = demoProducts.filter((x) => x.category === product.category && normalizeGroup(x) === group)
      } else {
        try {
          const group = product.variantGroup || ''
          const qs = new URLSearchParams({ category: product.category })
          if (group) qs.set('group', group)
          const data = await api.get(`/api/products?${qs.toString()}`)
          if (Array.isArray(data)) variants = group ? data : data.filter((x: Product) => normalizeGroup(x) === normalizeGroup(product))
        } catch {}
        if (variants.length <= 1) {
          const group = normalizeGroup(product)
          const local = demoProducts.filter((x) => x.category === product.category && normalizeGroup(x) === group)
          if (local.length > 1) variants = local
        }
      }
      const ordered = [...(variants.length ? variants : [product])].sort((a, b) => {
        const ap = a.isPrimary === false ? 1 : 0
        const bp = b.isPrimary === false ? 1 : 0
        if (ap !== bp) return ap - bp
        return (a.variantOrder ?? 0) - (b.variantOrder ?? 0)
      })
      openVariantPicker(product, ordered, cardRef.current?.getBoundingClientRect())
    } finally {
      setLoadingOptions(false)
    }
  }

  const wished = isWishlisted(product._id)
  const compared = isCompared(product._id)
  const image = !imgBroken ? (product.images?.[0] || '') : ''

  return (
    <motion.div
      ref={cardRef}
      variants={prefersReduced ? {} : scaleIn}
      whileHover={prefersReduced ? {} : { y: -6 }}
      transition={{ duration: 0.3 }}
      className="group relative overflow-hidden bg-surface border border-gold/20 h-full flex flex-col"
    >
      <div className="relative">
        <button
          type="button"
          onClick={handleImageOpen}
          className="block w-full text-left"
          aria-label={`Open full image for ${product.name}`}
        >
          <div className="relative aspect-[4/5] overflow-hidden bg-secondary">
            {image ? (
              <>
                <Image src={image} alt={product.name} fill sizes="(max-width: 480px) 100vw, (max-width: 768px) 50vw, (max-width: 1200px) 33vw, 25vw" className="object-contain p-2 transition-all duration-500 group-hover:opacity-0 group-hover:scale-[1.03]" onError={() => setImgBroken(true)} />
                <Image src={(!imgBroken && product.images?.[1]) ? product.images[1] : image} alt={`${product.name} alternate view`} fill sizes="(max-width: 480px) 100vw, (max-width: 768px) 50vw, (max-width: 1200px) 33vw, 25vw" className={`object-contain p-2 absolute inset-0 opacity-0 transition-all duration-500 group-hover:opacity-100 ${product.images?.[1] && !imgBroken ? 'scale-[1.03] group-hover:scale-100' : 'scale-105 group-hover:scale-100'}`} onError={() => setImgBroken(true)} />
              </>
            ) : (
              <div className="w-full h-full flex items-center justify-center">
                <span className="text-gold text-4xl font-cormorant">GO</span>
              </div>
            )}
          </div>
        </button>

        <button type="button" onClick={handleImageOpen} className="absolute left-2 top-2 z-10 px-2 py-1 bg-primary/85 border border-gold/20 text-[9px] font-cinzel tracking-[0.16em] uppercase text-textPrimary hover:text-gold hover:border-gold/60 transition-colors" aria-label={`Open full image for ${product.name}`}>
          View
        </button>

        <div className="absolute right-2 top-2 flex flex-col gap-2 opacity-100 sm:opacity-0 sm:translate-x-2 group-hover:opacity-100 group-hover:translate-x-0 transition-all duration-300">
          <button onClick={(e) => act(e, () => openQuickView(product))} className="w-9 h-9 bg-primary/90 border border-gold/20 text-textPrimary hover:text-gold hover:border-gold flex items-center justify-center transition-colors" aria-label="Quick view" title="Quick view"><FaEye size={14} /></button>
          <button onClick={(e) => act(e, () => { toggleWishlist(product); toast.success(wished ? 'Removed from wishlist' : 'Added to wishlist') })} className={`w-9 h-9 bg-primary/90 border flex items-center justify-center transition-colors ${wished ? 'border-gold text-gold' : 'border-gold/20 text-textPrimary hover:text-gold hover:border-gold'}`} aria-label="Wishlist" title="Wishlist"><FaHeart size={14} /></button>
          <button onClick={(e) => act(e, () => { toggleCompare(product); toast.success(compared ? 'Removed from compare' : 'Added to compare') })} className={`w-9 h-9 bg-primary/90 border flex items-center justify-center transition-colors ${compared ? 'border-gold text-gold' : 'border-gold/20 text-textPrimary hover:text-gold hover:border-gold'}`} aria-label="Compare" title="Compare"><FiShuffle size={14} /></button>
        </div>

        <div className="absolute bottom-0 left-0 right-0 bg-primary/90 backdrop-blur-sm py-3 text-center translate-y-0 md:translate-y-full group-hover:translate-y-0 transition-transform duration-300 hidden md:block">
          <button onClick={handleQuickAdd} className="text-gold text-xs tracking-[0.2em] uppercase font-jost hover:text-gold-light transition-colors disabled:opacity-50" disabled={!product.inStock}>
            {product.inStock ? 'Quick Add' : 'Out of Stock'}
          </button>
        </div>
      </div>

      <div className="p-4 flex flex-col flex-1">
        <p className="font-cinzel text-[10px] tracking-widest uppercase text-gold mb-2">{product.category}</p>
        <Link href={`/product/${product._id}`}>
          <h3 className="font-cormorant text-lg text-textPrimary mb-1 hover:text-gold transition-colors line-clamp-2 min-h-[3.2rem]">{product.name}</h3>
        </Link>
        {product.color && <p className="font-jost text-xs text-textSecondary mb-1">Color: {product.color}</p>}
        <p className="font-jost text-gold text-sm mb-3 mt-auto">
          {formatPrice(product.discountPrice ?? product.price)}
          {product.discountPrice ? <span className="ml-2 text-textSecondary text-xs line-through">{formatPrice(product.price)}</span> : null}
        </p>
        <div className="flex gap-2">
          <button type="button" onClick={handleQuickAdd} disabled={!product.inStock} className="flex-1 bg-gold text-buttonText py-2.5 font-cinzel text-[10px] tracking-[0.16em] uppercase hover:bg-gold-light transition-colors disabled:opacity-50">
            {product.inStock ? 'Add to Cart' : 'Out of Stock'}
          </button>
          <button type="button" onClick={handleBuyNow} disabled={!product.inStock} className="flex-1 border border-gold/60 text-textPrimary py-2.5 font-cinzel text-[10px] tracking-[0.16em] uppercase hover:border-gold hover:text-gold transition-colors disabled:opacity-50">
            Buy Now
          </button>
        </div>
        <button type="button" onClick={handleSelectOptions} disabled={loadingOptions} className="mt-3 font-cinzel text-[10px] tracking-[0.22em] uppercase text-textSecondary hover:text-gold border-b border-gold/30 hover:border-gold transition-colors disabled:opacity-60 self-start">
          {loadingOptions ? 'Loading…' : 'Select Options / Variants'}
        </button>
      </div>
    </motion.div>
  )
}
