'use client'

import { useEffect, useMemo, useRef, useState } from 'react'
import Image from 'next/image'
import { useSearchParams } from 'next/navigation'
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion'
import ProductCard from '@/components/ui/ProductCard'
import SectionHeading from '@/components/ui/SectionHeading'
import { Product, Category } from '@/types'
import { api } from '@/lib/api'
import { categories as defaultCategories, normalizeCategoryParam } from '@/lib/utils'
import { demoByCategory, demoProducts } from '@/lib/categoryCatalog'
import { staggerContainer } from '@/lib/animations'
import ImageLightbox from '@/components/ui/ImageLightbox'

const PAGE_SIZE = 24

export default function ShopClient() {
  const searchParams = useSearchParams()
  const categoryFilter = searchParams.get('category')
  const [products, setProducts] = useState<Product[]>([])
  const [categoryNames, setCategoryNames] = useState<string[]>(defaultCategories)
  const [categoryCounts, setCategoryCounts] = useState<Record<string, number>>({})
  const [loading, setLoading] = useState(true)
  const [loadingMore, setLoadingMore] = useState(false)
  const [hasMore, setHasMore] = useState(false)
  const [loadMoreError, setLoadMoreError] = useState('')
  const [selectedCategory, setSelectedCategory] = useState(categoryFilter || 'all')
  const [heroIndex, setHeroIndex] = useState(0)
  const prefersReduced = useReducedMotion()
  const requestId = useRef(0)

  useEffect(() => {
    api.get('/api/categories').then((d: Category[]) => {
      const names = Array.isArray(d) ? d.map((c) => c.name).filter(Boolean) : []
      const merged = [...defaultCategories]
      for (const n of names) if (!merged.includes(n)) merged.push(n)
      setCategoryNames(merged)
    }).catch(() => {})
  }, [])

  useEffect(() => {
    api.get('/api/products?limit=1000').then((d: Product[]) => {
      const list = Array.isArray(d) ? d.filter((p) => p.isPrimary !== false && p.published !== false) : []
      const counts: Record<string, number> = {}
      for (const p of list) counts[p.category] = (counts[p.category] || 0) + 1
      setCategoryCounts(counts)
    }).catch(() => {})
  }, [])

  useEffect(() => {
    if (categoryFilter) setSelectedCategory(categoryFilter)
  }, [categoryFilter])

  useEffect(() => {
    const currentRequestId = ++requestId.current
    setLoading(true)
    setHasMore(false)
    setLoadMoreError('')
    const params = new URLSearchParams({ limit: String(PAGE_SIZE), skip: '0' })
    if (selectedCategory !== 'all') params.set('category', selectedCategory)
    api
      .get(`/api/products?${params.toString()}`)
      .then((data) => {
        if (requestId.current !== currentRequestId) return
        const demo = demoByCategory(selectedCategory)
        const results = Array.isArray(data) ? data.filter((p: Product) => p.isPrimary !== false) : []
        setProducts(results.length > 0 ? results : demo)
        setHasMore(results.length === PAGE_SIZE)
      })
      .catch(() => {
        if (requestId.current === currentRequestId) setProducts(demoByCategory(selectedCategory))
      })
      .finally(() => {
        if (requestId.current === currentRequestId) setLoading(false)
      })
  }, [selectedCategory])

  const loadMore = async () => {
    const currentRequestId = requestId.current
    const params = new URLSearchParams({
      limit: String(PAGE_SIZE),
      skip: String(products.length),
    })
    if (selectedCategory !== 'all') params.set('category', selectedCategory)
    setLoadingMore(true)
    setLoadMoreError('')
    try {
      const data = await api.get(`/api/products?${params.toString()}`)
      if (requestId.current !== currentRequestId) return
      const results = Array.isArray(data) ? data.filter((p: Product) => p.isPrimary !== false) : []
      setProducts((current) => [...current, ...results])
      setHasMore(results.length === PAGE_SIZE)
    } catch (error) {
      if (requestId.current === currentRequestId) {
        setLoadMoreError(error instanceof Error ? error.message : 'Unable to load more products.')
      }
    } finally {
      if (requestId.current === currentRequestId) setLoadingMore(false)
    }
  }

  const heroImages = useMemo(() => {
    const fromProducts = products.map((p) => p.images?.[0]).filter((x): x is string => !!x)
    const fromDemo = demoProducts.map((p) => p.images?.[0]).filter((x): x is string => !!x)
    const merged = Array.from(new Set([...fromProducts, ...fromDemo]))
    return merged.slice(0, 8)
  }, [products])

  useEffect(() => {
    setHeroIndex(0)
  }, [selectedCategory, heroImages.length])

  useEffect(() => {
    if (prefersReduced || heroImages.length < 2) return
    const t = setInterval(() => setHeroIndex((i) => (i + 1) % heroImages.length), 4500)
    return () => clearInterval(t)
  }, [prefersReduced, heroImages.length])

  return (
    <div className="bg-primary">
      <ImageLightbox />
      <section className="relative h-[42vh] min-h-[280px] max-h-[420px] flex items-center justify-center overflow-hidden border-b border-gold/20">
        <div className="absolute inset-0">
          <AnimatePresence initial={false} mode="sync">
            {heroImages[heroIndex] ? (
              <motion.div
                key={heroImages[heroIndex]}
                initial={prefersReduced ? false : { opacity: 0, scale: 1.08, x: 28 }}
                animate={{ opacity: 1, scale: 1, x: 0 }}
                exit={prefersReduced ? { opacity: 0 } : { opacity: 0, scale: 1.04, x: -28 }}
                transition={{ duration: 1, ease: [0.22, 1, 0.36, 1] }}
                className="absolute inset-0"
              >
                <Image src={heroImages[heroIndex]} alt="" fill priority={heroIndex === 0} sizes="100vw" className="object-cover object-center" />
              </motion.div>
            ) : (
              <div className="absolute inset-0 bg-gradient-to-b from-primary via-secondary to-primary" />
            )}
          </AnimatePresence>
        </div>
        <div className="absolute inset-0 bg-gradient-to-b from-primary/80 via-primary/55 to-primary/90" />
        <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_center,rgba(201,168,76,0.08),transparent_55%)]" />
        <div className="relative z-10 text-center px-4">
          <p className="font-cinzel text-xs tracking-widest uppercase text-gold mb-3">GOD&apos;S OWN STORE</p>
          <h1 className="font-cormorant text-4xl md:text-6xl text-textPrimary mb-2">Our Collection</h1>
          <p className="font-cinzel text-[11px] tracking-widest uppercase text-textSecondary">
            {selectedCategory === 'all' ? 'All Pieces' : selectedCategory}
          </p>
        </div>
      </section>

      <div className="py-16 px-4 max-w-7xl mx-auto">
        <SectionHeading title="Shop" subtitle={selectedCategory === 'all' ? 'All Pieces' : selectedCategory} />

        <div className="flex flex-wrap gap-3 justify-center mb-12">
          <button
            onClick={() => setSelectedCategory('all')}
            className={`font-cinzel text-[10px] sm:text-xs tracking-widest uppercase px-4 sm:px-6 py-2 border transition-colors ${selectedCategory === 'all' ? 'bg-gold text-buttonText border-gold' : 'border-gold/20 text-textSecondary hover:border-gold/50'}`}
          >
            All{Object.keys(categoryCounts).length ? ` (${Object.values(categoryCounts).reduce((a,b)=>a+b,0)})` : ''}
          </button>
          {categoryNames.map((cat) => (
            <button
              key={cat}
              onClick={() => setSelectedCategory(cat)}
              className={`font-cinzel text-[10px] sm:text-xs tracking-widest uppercase px-4 sm:px-6 py-2 border transition-colors ${selectedCategory === cat ? 'bg-gold text-buttonText border-gold' : 'border-gold/20 text-textSecondary hover:border-gold/50'}`}
            >
              {cat}{categoryCounts[cat] !== undefined ? ` (${categoryCounts[cat]})` : ''}
            </button>
          ))}
        </div>

        {loading ? (
          <div className="text-center text-textSecondary">Loading...</div>
        ) : products.length === 0 ? (
          <div className="text-center text-textSecondary">No products found in this category yet.</div>
        ) : (
          <>
            <motion.div
              variants={prefersReduced ? {} : staggerContainer}
              initial="hidden"
              animate="visible"
              className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-8"
            >
              {products.map((product) => (
                <ProductCard key={product._id} product={product} />
              ))}
            </motion.div>
            {hasMore && (
              <div className="text-center mt-12">
                <button
                  type="button"
                  onClick={loadMore}
                  disabled={loadingMore}
                  className="font-cinzel text-xs tracking-widest uppercase px-8 py-3 border border-gold/40 text-gold hover:bg-gold hover:text-buttonText transition-colors disabled:opacity-60"
                >
                  {loadingMore ? 'Loading...' : 'Load More'}
                </button>
                {loadMoreError && <p role="alert" className="text-red-400 text-sm mt-3">{loadMoreError}</p>}
              </div>
            )}
          </>
        )}
      </div>
    </div>
  )
}

