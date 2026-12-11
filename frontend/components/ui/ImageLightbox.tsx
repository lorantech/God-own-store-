'use client'

import { useEffect, useState } from 'react'
import type { MouseEvent } from 'react'
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion'
import { FaChevronLeft, FaChevronRight, FaSearchMinus, FaSearchPlus, FaTimes } from 'react-icons/fa'
import { useShopUI } from '@/context/ShopUIContext'

export default function ImageLightbox() {
  const { imageViewer, closeImageViewer, setImageViewerIndex } = useShopUI()
  const prefersReduced = useReducedMotion()
  const [zoom, setZoom] = useState(1)
  const [broken, setBroken] = useState<Record<string, boolean>>({})

  const open = !!imageViewer
  const images = (imageViewer?.images || []).filter(Boolean)
  const index = Math.min(imageViewer?.index || 0, Math.max(images.length - 1, 0))
  const src = images[index] || ''
  const title = imageViewer?.title || 'Product image'

  useEffect(() => { setZoom(1) }, [index, open, src])
  useEffect(() => {
    if (!open) return
    const prev = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') closeImageViewer()
      if (e.key === 'ArrowRight' && images.length > 1) setImageViewerIndex(index + 1)
      if (e.key === 'ArrowLeft' && images.length > 1) setImageViewerIndex(index - 1)
      if (e.key === '+' || e.key === '=') setZoom((z) => Math.min(3, +(z + 0.25).toFixed(2)))
      if (e.key === '-') setZoom((z) => Math.max(1, +(z - 0.25).toFixed(2)))
    }
    window.addEventListener('keydown', onKey)
    return () => { document.body.style.overflow = prev; window.removeEventListener('keydown', onKey) }
  }, [open, index, images.length, closeImageViewer, setImageViewerIndex])

  const prev = () => setImageViewerIndex(index - 1)
  const next = () => setImageViewerIndex(index + 1)
  const showFallback = !src || !!broken[src]

  return (
    <AnimatePresence>
      {open && (
        <motion.div className="fixed inset-0 z-[120] bg-black/95" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} role="dialog" aria-modal="true" aria-label="Image viewer">
          <button type="button" className="absolute inset-0 w-full h-full cursor-zoom-out" aria-label="Close image viewer" onClick={closeImageViewer} />
          <div className="absolute inset-0 pointer-events-none flex flex-col">
            <div className="pointer-events-auto flex items-center justify-between gap-3 px-3 sm:px-5 py-3 border-b border-gold/15 bg-black/50 backdrop-blur-sm">
              <div className="min-w-0">
                <p className="font-cinzel text-[10px] tracking-[0.25em] uppercase text-gold">Image Viewer</p>
                <p className="font-jost text-sm text-textPrimary truncate">{title}{images.length > 1 ? ` (${index + 1}/${images.length})` : ''}</p>
              </div>
              <div className="flex items-center gap-2">
                <button type="button" onClick={() => setZoom((z) => Math.max(1, +(z - 0.25).toFixed(2)))} className="w-10 h-10 border border-gold/25 text-textPrimary hover:text-gold hover:border-gold/60 flex items-center justify-center" aria-label="Zoom out"><FaSearchMinus size={14} /></button>
                <button type="button" onClick={() => setZoom((z) => Math.min(3, +(z + 0.25).toFixed(2)))} className="w-10 h-10 border border-gold/25 text-textPrimary hover:text-gold hover:border-gold/60 flex items-center justify-center" aria-label="Zoom in"><FaSearchPlus size={14} /></button>
                <button type="button" onClick={closeImageViewer} className="w-10 h-10 border border-gold/25 text-textPrimary hover:text-gold hover:border-gold/60 flex items-center justify-center" aria-label="Close image viewer"><FaTimes size={15} /></button>
              </div>
            </div>

            <div className="relative flex-1 min-h-0 flex items-center justify-center px-3 sm:px-14 py-4 sm:py-6" onClick={(e: MouseEvent<HTMLDivElement>) => { if (e.target === e.currentTarget) closeImageViewer() }}>
              {images.length > 1 && (
                <>
                  <button type="button" onClick={prev} className="pointer-events-auto absolute left-2 sm:left-4 top-1/2 -translate-y-1/2 z-10 w-11 h-11 border border-gold/25 bg-black/60 text-textPrimary hover:text-gold hover:border-gold/60 flex items-center justify-center" aria-label="Previous image"><FaChevronLeft /></button>
                  <button type="button" onClick={next} className="pointer-events-auto absolute right-2 sm:right-4 top-1/2 -translate-y-1/2 z-10 w-11 h-11 border border-gold/25 bg-black/60 text-textPrimary hover:text-gold hover:border-gold/60 flex items-center justify-center" aria-label="Next image"><FaChevronRight /></button>
                </>
              )}

              <motion.div
                key={src || 'fallback'}
                initial={prefersReduced ? false : { opacity: 0, scale: 0.98 }}
                animate={{ opacity: 1, scale: 1 }}
                exit={prefersReduced ? { opacity: 0 } : { opacity: 0, scale: 0.98 }}
                transition={{ duration: 0.2 }}
                className="pointer-events-auto relative w-full max-w-6xl flex items-center justify-center overflow-auto"
                onClick={(e: MouseEvent<HTMLDivElement>) => e.stopPropagation()}
              >
                {showFallback ? (
                  <div className="w-full max-w-lg aspect-square bg-secondary border border-gold/20 flex flex-col items-center justify-center text-center p-8">
                    <span className="text-gold text-6xl font-cormorant mb-3">GO</span>
                    <p className="font-cinzel text-xs tracking-widest uppercase text-textSecondary">Image unavailable</p>
                  </div>
                ) : (
                  <div className="w-full h-[68vh] sm:h-[76vh] md:h-[80vh] max-h-[82vh] flex items-center justify-center overflow-auto">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={src}
                      alt={title}
                      className="max-w-full max-h-full w-auto h-auto object-contain select-none"
                      style={{ transform: `scale(${zoom})`, transformOrigin: 'center center', transition: prefersReduced ? 'none' : 'transform 160ms ease-out' }}
                      onError={() => setBroken((m) => ({ ...m, [src]: true }))}
                      draggable={false}
                    />
                  </div>
                )}
              </motion.div>
            </div>

            {images.length > 1 && (
              <div className="pointer-events-auto px-3 sm:px-6 py-3 border-t border-gold/15 bg-black/50 backdrop-blur-sm overflow-x-auto">
                <div className="flex gap-2 min-w-max mx-auto w-fit">
                  {images.map((img, i) => (
                    <button key={`${img}-${i}`} type="button" onClick={() => setImageViewerIndex(i)} className={`relative w-14 h-14 sm:w-16 sm:h-16 border overflow-hidden bg-secondary ${i === index ? 'border-gold ring-1 ring-gold/40' : 'border-gold/20 hover:border-gold/50'}`} aria-label={`View image ${i + 1}`}>
                      {!broken[img] ? (
                        /* eslint-disable-next-line @next/next/no-img-element */
                        <img src={img} alt={`${title} ${i + 1}`} className="w-full h-full object-cover" loading="lazy" onError={() => setBroken((m) => ({ ...m, [img]: true }))} />
                      ) : <span className="absolute inset-0 flex items-center justify-center text-gold font-cormorant">GO</span>}
                    </button>
                  ))}
                </div>
              </div>
            )}
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  )
}
