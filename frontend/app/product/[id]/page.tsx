'use client'

import { useEffect, useMemo, useRef, useState } from 'react'
import Image from 'next/image'
import Link from 'next/link'
import { useParams, useRouter } from 'next/navigation'
import { Product } from '@/types'
import { api } from '@/lib/api'
import { formatPrice } from '@/lib/utils'
import GoldButton from '@/components/ui/GoldButton'
import { useCart } from '@/context/CartContext'
import { demoProducts } from '@/lib/categoryCatalog'
import { FaWhatsapp } from 'react-icons/fa'
import { AnimatePresence, motion, useInView, useReducedMotion } from 'framer-motion'
import { fadeUp, imageReveal } from '@/lib/animations'
import toast from 'react-hot-toast'

export default function ProductPage() {
  const params = useParams()
  const router = useRouter()
  const [product, setProduct] = useState<Product | null>(null)
  const [variants, setVariants] = useState<Product[]>([])
  const [loading, setLoading] = useState(true)
  const [selectedImage, setSelectedImage] = useState(0)
  const [qty, setQty] = useState(1)
  const { addToCart } = useCart()
  const prefersReduced = useReducedMotion()
  const addRef = useRef<HTMLDivElement>(null)
  const addInView = useInView(addRef, { margin: '0px 0px -80px 0px' })

  useEffect(() => {
    if (!params.id) return
    let active = true
    const id = String(params.id)

    const apply = (p: Product, pool: Product[]) => {
      if (!active) return
      setProduct(p)
      const group = p.variantGroup || `${p.category}::${p.name.replace(/\s*\([^)]*\)\s*$/, '').trim()}`
      const same = pool.filter((x) => x.category === p.category && (x.variantGroup || `${x.category}::${x.name.replace(/\s*\([^)]*\)\s*$/, '').trim()}`) === group)
      setVariants(same.length ? same : [p])
      setSelectedImage(0)
      setQty(1)
    }

    const demo = demoProducts.find((p) => p._id === id)
    if (demo) { apply(demo, demoProducts); setLoading(false); return }

    api.get(`/api/products/${id}`)
      .then(async (p: Product) => {
        if (!p || (p as any).published === false) { if (active) setProduct(null); return }
        let pool: Product[] = []
        try {
          const res = await api.get(`/api/products?category=${encodeURIComponent(p.category)}&group=${encodeURIComponent(p.variantGroup || '')}`)
          pool = Array.isArray(res) ? res : []
        } catch { pool = [] }
        apply(p, pool.length ? pool : [p])
      })
      .catch(() => active && setProduct(null))
      .finally(() => active && setLoading(false))

    return () => { active = false }
  }, [params.id])

  const otherVariants = useMemo(() => (product ? variants.filter((v) => v._id !== product._id) : []), [variants, product])

  if (loading) return <div className="py-20 text-center text-textSecondary">Loading...</div>
  if (!product) return <div className="py-20 text-center text-textSecondary">Product not found</div>

  const handleWhatsAppInquiry = () => {
    const message = encodeURIComponent(`Hi, I'm interested in ${product.name}${product.color ? ` (${product.color})` : ''} - ${formatPrice(product.discountPrice ?? product.price)}`)
    window.open(`https://wa.me/2347032835379?text=${message}`, '_blank')
  }

  const addCurrent = (openDrawer: boolean) => {
    if (!product.inStock) { toast.error('This product is currently out of stock.'); return false }
    addToCart(product, { quantity: qty, selectedColor: product.color, variantId: product._id, openDrawer })
    return true
  }
  const handleAdd = () => { if (addCurrent(true)) toast.success('Added to cart') }
  const handleBuyNow = () => { if (addCurrent(false)) router.push('/checkout') }

  return (
    <div className="py-20 px-4 max-w-7xl mx-auto">
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-12">
        <div>
          <motion.div variants={prefersReduced ? {} : imageReveal} initial="hidden" animate="visible" className="relative h-[500px] mb-4 overflow-hidden">
            <AnimatePresence mode="wait">
              {product.images[selectedImage] ? (
                <motion.div key={product.images[selectedImage]} initial={prefersReduced ? false : { opacity: 0 }} animate={{ opacity: 1 }} exit={prefersReduced ? {} : { opacity: 0 }} transition={{ duration: 0.3 }} className="absolute inset-0">
                  <Image src={product.images[selectedImage]} alt={`${product.name}${product.color ? ` - ${product.color}` : ''}`} fill className="object-cover" priority />
                </motion.div>
              ) : (
                <div className="w-full h-full bg-secondary flex items-center justify-center">
                  <span className="text-gold text-6xl font-cormorant">GO</span>
                </div>
              )}
            </AnimatePresence>
          </motion.div>
          {product.images.length > 1 && (
            <div className="flex gap-4">
              {product.images.map((img, idx) => (
                <button key={idx} onClick={() => setSelectedImage(idx)} className={`relative w-20 h-20 border transition-all duration-300 ${selectedImage === idx ? 'border-gold scale-105' : 'border-gold/20 hover:border-gold/60'}`} aria-label={`View image ${idx + 1}`}>
                  <Image src={img} alt={`${product.name} image ${idx + 1}`} fill className="object-cover" />
                </button>
              ))}
            </div>
          )}
        </div>

        <motion.div variants={prefersReduced ? {} : { visible: { transition: { staggerChildren: 0.08 } } }} initial="hidden" animate="visible">
          <motion.p variants={prefersReduced ? {} : fadeUp} className="font-cinzel text-xs tracking-widest uppercase text-gold mb-4">{product.category}</motion.p>
          <motion.h1 variants={prefersReduced ? {} : fadeUp} className="font-cormorant text-4xl md:text-5xl text-textPrimary mb-4">{product.name}</motion.h1>
          {product.color && <motion.p variants={prefersReduced ? {} : fadeUp} className="font-jost text-sm text-textSecondary mb-2">Selected Color: <span className="text-textPrimary">{product.color}</span></motion.p>}
          <motion.p variants={prefersReduced ? {} : fadeUp} className="text-textPrimary text-2xl mb-6">
            {formatPrice(product.discountPrice ?? product.price)}
            {product.discountPrice ? <span className="ml-2 text-textSecondary text-base line-through">{formatPrice(product.price)}</span> : null}
          </motion.p>
          <motion.div variants={prefersReduced ? {} : fadeUp} className="border-t border-gold/20 pt-6 mb-6">
            <p className="text-textSecondary leading-relaxed">{product.description}</p>
          </motion.div>

          {otherVariants.length > 0 && (
            <motion.div variants={prefersReduced ? {} : fadeUp} className="mt-8 border-t border-gold/20 pt-6">
              <p className="font-cinzel text-xs tracking-widest uppercase text-gold mb-4">Available Colors / Variants</p>
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                {otherVariants.map((v) => (
                  <div key={v._id} className="group border border-gold/20 bg-secondary/40 hover:border-gold/60 transition-colors">
                    <Link href={`/product/${v._id}`} className="block">
                      <div className="relative aspect-square overflow-hidden">
                        {v.images[0] ? (
                          <Image src={v.images[0]} alt={`${v.name}${v.color ? ` ${v.color}` : ''}`} fill className="object-cover transition-transform duration-500 group-hover:scale-105" sizes="160px" />
                        ) : (
                          <div className="w-full h-full flex items-center justify-center text-gold font-cormorant">GO</div>
                        )}
                      </div>
                      <div className="p-2">
                        <p className="text-[11px] font-cinzel tracking-wider uppercase text-textPrimary truncate">{v.color || 'Variant'}</p>
                        <p className="text-[11px] text-gold">{formatPrice(v.discountPrice ?? v.price)}</p>
                      </div>
                    </Link>
                    <div className="px-2 pb-2 flex gap-2">
                      <button
                        type="button"
                        disabled={!v.inStock}
                        onClick={() => {
                          if (!v.inStock) { toast.error('This variant is out of stock.'); return }
                          addToCart(v, { quantity: 1, selectedColor: v.color, variantId: v._id, openDrawer: true })
                          toast.success('Added to cart')
                        }}
                        className="flex-1 bg-gold text-buttonText py-2 font-cinzel text-[9px] tracking-[0.12em] uppercase hover:bg-gold-light transition-colors disabled:opacity-50"
                      >
                        {v.inStock ? 'Add to Cart' : 'Out of Stock'}
                      </button>
                      <button
                        type="button"
                        disabled={!v.inStock}
                        onClick={() => {
                          if (!v.inStock) { toast.error('This variant is out of stock.'); return }
                          addToCart(v, { quantity: 1, selectedColor: v.color, variantId: v._id, openDrawer: false })
                          router.push('/checkout')
                        }}
                        className="flex-1 border border-gold/60 text-textPrimary py-2 font-cinzel text-[9px] tracking-[0.12em] uppercase hover:border-gold hover:text-gold transition-colors disabled:opacity-50"
                      >
                        Buy Now
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </motion.div>
          )}

          <motion.div ref={addRef} variants={prefersReduced ? {} : fadeUp} className="space-y-4 mt-8">
            <div className="flex items-center gap-3">
              <span className="font-cinzel text-[10px] tracking-widest uppercase text-textSecondary">Qty</span>
              <div className="flex items-center border border-gold/30 bg-primary/40 w-fit">
                <button type="button" onClick={() => setQty((q) => Math.max(1, q - 1))} className="px-3 py-2 text-textSecondary hover:text-gold" aria-label="Decrease quantity">-</button>
                <span className="px-3 font-jost text-sm text-textPrimary min-w-[2.25rem] text-center">{qty}</span>
                <button type="button" onClick={() => setQty((q) => Math.min(99, q + 1))} className="px-3 py-2 text-textSecondary hover:text-gold" aria-label="Increase quantity">+</button>
              </div>
            </div>
            <div className="flex flex-col sm:flex-row gap-3">
              <GoldButton onClick={handleAdd} className="w-full sm:w-auto" disabled={!product.inStock}>
                {product.inStock ? 'Add to Cart' : 'Out of Stock'}
              </GoldButton>
              <button onClick={handleBuyNow} disabled={!product.inStock} className="w-full sm:w-auto bg-transparent border border-gold text-gold px-8 py-3 font-cinzel text-xs tracking-widest uppercase hover:bg-gold hover:text-buttonText transition-colors disabled:opacity-50">
                Buy Now
              </button>
            </div>
            <button onClick={handleWhatsAppInquiry} className="w-full sm:w-auto bg-[#25D366] text-white px-8 py-3 font-cinzel text-xs tracking-widest uppercase hover:bg-[#20BA5A] transition-colors inline-flex items-center justify-center gap-2">
              <FaWhatsapp size={18} />
              Enquire via WhatsApp
            </button>
          </motion.div>
          <motion.p variants={prefersReduced ? {} : fadeUp} className={`mt-6 text-sm ${product.inStock ? 'text-green-400' : 'text-red-400'}`}>
            {product.inStock ? 'In Stock' : 'Out of Stock'}
          </motion.p>
        </motion.div>
      </div>

      <AnimatePresence>
        {!addInView && (
          <motion.div initial={prefersReduced ? false : { y: '100%' }} animate={{ y: 0 }} exit={prefersReduced ? { opacity: 0 } : { y: '100%' }} transition={{ duration: 0.3, ease: [0.25, 0.1, 0.25, 1] }} className="fixed bottom-0 left-0 right-0 z-40 bg-primary/95 backdrop-blur-md border-t border-gold/20 px-4 py-3">
            <div className="max-w-7xl mx-auto flex items-center justify-between gap-4">
              <div className="min-w-0">
                <p className="font-cormorant text-textPrimary truncate">{product.name}{product.color ? ` (${product.color})` : ''}</p>
                <p className="text-gold text-sm">{formatPrice(product.discountPrice ?? product.price)}</p>
              </div>
              <div className="flex gap-2 shrink-0">
                <GoldButton onClick={handleAdd} className="shrink-0" disabled={!product.inStock}>Add to Cart</GoldButton>
                <button onClick={handleBuyNow} disabled={!product.inStock} className="px-4 py-3 border border-gold text-gold font-cinzel text-xs tracking-widest uppercase hover:bg-gold hover:text-buttonText transition-colors disabled:opacity-50">Buy Now</button>
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  )
}
