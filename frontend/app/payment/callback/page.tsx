'use client'

import Link from 'next/link'
import { Suspense, useEffect, useState } from 'react'
import { useSearchParams } from 'next/navigation'
import { api } from '@/lib/api'
import { Order } from '@/types'
import { formatPrice } from '@/lib/utils'

function PaymentCallbackInner() {
  const params = useSearchParams()
  const reference = params.get('reference') || params.get('trxref') || ''
  const [loading, setLoading] = useState(true)
  const [order, setOrder] = useState<Order | null>(null)
  const [error, setError] = useState('')

  useEffect(() => {
    let active = true
    const run = async () => {
      if (!reference) { setError('Missing payment reference.'); setLoading(false); return }
      try {
        const res = await api.get(`/api/orders/verify/${encodeURIComponent(reference)}`)
        if (!active) return
        setOrder(res?.order || null)
        if (!res?.order) setError('Order not found for this payment reference.')
      } catch (e: any) {
        if (!active) return
        setError(e?.message || 'Unable to verify payment right now.')
      } finally {
        if (active) setLoading(false)
      }
    }
    run()
    return () => { active = false }
  }, [reference])

  const status = order?.paymentStatus
  const title = status === 'PAID' ? 'Payment Successful' : status === 'PENDING' || status === 'PROCESSING' ? 'Payment Processing' : status === 'FAILED' || status === 'REJECTED' || status === 'EXPIRED' ? 'Payment Not Completed' : 'Payment Status'
  const message =
    status === 'PAID' ? 'Your payment was verified successfully. Your order is now being processed.'
    : status === 'PENDING' || status === 'PROCESSING' ? 'Your payment is being confirmed. If you just paid, refresh this page in a moment.'
    : status === 'FAILED' || status === 'REJECTED' ? 'The payment was not successful. You can return to checkout and try again.'
    : status === 'EXPIRED' ? 'This payment request expired. Please start a new payment from checkout.'
    : error || 'We could not confirm the payment status.'

  return (
    <div className="min-h-screen bg-primary py-16 px-4">
      <div className="max-w-3xl mx-auto bg-surface border border-gold/20 p-6 md:p-8">
        <p className="font-cinzel text-xs tracking-widest uppercase text-gold mb-3">Payment Verification</p>
        <h1 className="font-cormorant text-4xl text-textPrimary mb-4">{loading ? 'Verifying Payment...' : title}</h1>
        <p className="text-textSecondary mb-6">{loading ? 'Please wait while we confirm your transaction securely with Paystack.' : message}</p>

        {!loading && order && (
          <div className="border border-gold/15 bg-primary/40 p-4 space-y-2 text-sm">
            <p className="text-textSecondary"><span className="text-textPrimary">Order Reference:</span> {order.orderReference}</p>
            <p className="text-textSecondary"><span className="text-textPrimary">Payment Reference:</span> <span className="font-mono text-xs">{order.paymentReference || reference}</span></p>
            <p className="text-textSecondary"><span className="text-textPrimary">Payment Status:</span> <span className="text-gold font-semibold">{order.paymentStatus}</span></p>
            <p className="text-textSecondary"><span className="text-textPrimary">Order Status:</span> {order.orderStatus}</p>
            <p className="text-textSecondary"><span className="text-textPrimary">Amount:</span> {formatPrice(order.total)}</p>
            {order.paymentChannel && <p className="text-textSecondary"><span className="text-textPrimary">Channel:</span> {order.paymentChannel}</p>}
          </div>
        )}

        {!loading && error && !order && <div className="border border-red-500/30 bg-red-500/10 p-4 text-red-200 text-sm">{error}</div>}

        <div className="mt-8 flex flex-wrap gap-3">
          <Link href="/shop" className="px-6 py-3 border border-gold/30 text-textPrimary font-cinzel text-xs tracking-widest uppercase hover:border-gold hover:text-gold transition-colors">Continue Shopping</Link>
          <Link href="/checkout" className="px-6 py-3 bg-gold text-buttonText font-cinzel text-xs tracking-widest uppercase hover:bg-gold-light transition-colors">Back to Checkout</Link>
        </div>
        <p className="text-textSecondary text-xs mt-6">Payment confirmation is based on secure server-side Paystack verification.</p>
      </div>
    </div>
  )
}

export default function PaymentCallbackPage() {
  return (
    <Suspense fallback={<div className="min-h-screen bg-primary py-16 px-4"><div className="max-w-3xl mx-auto text-textSecondary">Verifying payment...</div></div>}>
      <PaymentCallbackInner />
    </Suspense>
  )
}
