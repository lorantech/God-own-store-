import type { Metadata } from 'next'
import { Suspense } from 'react'
import ShopClient from './ShopClient'

export const metadata: Metadata = {
  title: 'Shop Luxury Jewelry | Necklaces, Rings, Bracelets & More',
  description: "Browse GOD'S OWN STORE luxury jewelry collection. Shop Necklaces & Pendants, Rings, Bracelets & Bangles, Earrings & Sets, Watches, and Customised Jewelry. Premium quality, Lagos delivery.",
  alternates: {
    canonical: 'https://godownstore.com.ng/shop',
  },
  openGraph: {
    title: "Shop Luxury Jewelry | GOD'S OWN STORE",
    description: 'Browse our premium jewelry collection - Necklaces, Rings, Bracelets, Earrings, Watches & Custom Jewelry.',
    url: 'https://godownstore.com.ng/shop',
    images: [{ url: '/hero-images/logo.png', width: 1200, height: 630, alt: "GOD'S OWN STORE Jewelry Collection" }],
  },
  twitter: {
    card: 'summary_large_image',
    title: "Shop Luxury Jewelry | GOD'S OWN STORE",
    description: 'Browse our premium jewelry collection - Necklaces, Rings, Bracelets, Earrings, Watches & Custom Jewelry.',
    images: ['/hero-images/logo.png'],
  },
}

export default function ShopPage() {
  return (
    <Suspense fallback={<div className="py-20 text-center text-textSecondary">Loading...</div>}>
      <ShopClient />
    </Suspense>
  )
}
