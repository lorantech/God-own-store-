import { MetadataRoute } from 'next'
import { Product } from '@/types'

const BASE_URL = (process.env.NEXT_PUBLIC_SITE_URL || 'https://godownstore.com.ng').replace(/\/$/, '')

async function fetchProducts(): Promise<Product[]> {
  try {
    const res = await fetch(`${BASE_URL}/api/products?limit=1000`, { next: { revalidate: 3600 } })
    if (!res.ok) return []
    const data = await res.json()
    const list = Array.isArray(data) ? data : (data?.products || data?.data || [])
    return Array.isArray(list) ? list.filter((p: Product) => p.isPrimary !== false && p.published !== false && p._id) : []
  } catch {
    return []
  }
}

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const products = await fetchProducts()

  const staticRoutes: MetadataRoute.Sitemap = [
    {
      url: BASE_URL,
      lastModified: new Date(),
      changeFrequency: 'weekly',
      priority: 1,
    },
    {
      url: `${BASE_URL}/shop`,
      lastModified: new Date(),
      changeFrequency: 'daily',
      priority: 0.9,
    },
    {
      url: `${BASE_URL}/about`,
      lastModified: new Date(),
      changeFrequency: 'monthly',
      priority: 0.7,
    },
    {
      url: `${BASE_URL}/contact`,
      lastModified: new Date(),
      changeFrequency: 'monthly',
      priority: 0.7,
    },
    {
      url: `${BASE_URL}/ceo-corner`,
      lastModified: new Date(),
      changeFrequency: 'monthly',
      priority: 0.6,
    },
    {
      url: `${BASE_URL}/testimonials`,
      lastModified: new Date(),
      changeFrequency: 'weekly',
      priority: 0.6,
    },
  ]

  const productRoutes = products.map((product) => ({
    url: `${BASE_URL}/product/${product._id}`,
    lastModified: product.createdAt ? new Date(product.createdAt) : new Date(),
    changeFrequency: 'weekly' as const,
    priority: 0.8,
  }))

  const categoryRoutes: MetadataRoute.Sitemap = [
    'Necklaces & Pendants',
    'Rings',
    'Bracelets & Bangles',
    'Earrings & Sets',
    'Watches',
    'Customised Jewelry',
    'Airpods',
    'Bag',
    'Power Bank',
  ].map((category) => ({
    url: `${BASE_URL}/shop?category=${encodeURIComponent(category)}`,
    lastModified: new Date(),
    changeFrequency: 'daily',
    priority: 0.7,
  }))

  return [...staticRoutes, ...productRoutes, ...categoryRoutes]
}