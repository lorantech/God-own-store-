import { MetadataRoute } from 'next'
import { api } from '@/lib/api'
import { Product } from '@/types'
import { demoProducts } from '@/lib/categoryCatalog'

const BASE_URL = 'https://godownstore.com.ng'

async function fetchProducts(): Promise<Product[]> {
  try {
    const data = await api.get('/api/products?limit=1000')
    if (Array.isArray(data)) {
      return data.filter((p: Product) => p.isPrimary !== false && p.published !== false)
    }
  } catch (error) {
    console.warn('Failed to fetch products for sitemap, using demo products:', error)
  }
  return demoProducts.filter((p) => p.isPrimary !== false)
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

  const categoryRoutes = [
    'Necklaces & Pendants',
    'Rings',
    'Bracelets & Bangles',
    'Earrings & Sets',
    'Watches',
    'Customised Jewelry',
  ].map((category) => ({
    url: `${BASE_URL}/shop?category=${encodeURIComponent(category)}`,
    lastModified: new Date(),
    changeFrequency: 'daily' as const,
    priority: 0.7,
  }))

  return [...staticRoutes, ...productRoutes, ...categoryRoutes]
}