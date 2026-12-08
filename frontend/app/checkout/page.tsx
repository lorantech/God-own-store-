'use client'

import Link from 'next/link'
import { useEffect, useMemo, useState } from 'react'
import toast from 'react-hot-toast'
import { FaWhatsapp, FaCopy, FaLock, FaUniversity, FaCreditCard, FaCheckCircle, FaArrowLeft } from 'react-icons/fa'
import { useCart } from '@/context/CartContext'
import { api } from '@/lib/api'
import { formatPrice } from '@/lib/utils'
import { Order, Settings } from '@/types'
import { buildWhatsAppOrderMessage, buildWhatsAppUrl, getWhatsAppNumber, WHATSAPP_NUMBER_DISPLAY } from '@/lib/whatsapp'
import CloudinaryUpload from '@/components/admin/CloudinaryUpload'

const defaultSettings: Settings = {
  storeName: "GOD'S OWN STORE",
  tagline: 'Dealer in All Kind of Jewelries',
  whatsapp: '2347032835379',
  bankName: 'First City Monument Bank (FCMB)',
  accountName: 'Godown jewelry store',
  accountNumber: '2007523936',
  deliveryFee: 0,
}

function makeClientReference() { return `web-${Date.now()}-${Math.random().toString(36).slice(2, 10)}` }

function normalizeNgPhone(input: string) {
  const raw = input.trim()
  let n = raw.replace(/[^\d+]/g, '')
  if (n.startsWith('+')) n = n.slice(1)
  if (n.startsWith('234')) { /* ok */ }
  else if (n.startsWith('0')) n = '234' + n.slice(1)
  else if (n.length === 10) n = '234' + n
  return { ok: /^234\d{8,10}$/.test(n), normalized: n.startsWith('234') ? `+${n}` : raw }
}

export default function CheckoutPage() {
  const { items, subtotal, clearCart } = useCart()
  const [settings, setSettings] = useState<Settings>(defaultSettings)
  const [name, setName] = useState('')
  const [email, setEmail] = useState('')
  const [phone, setPhone] = useState('')
  const [state, setState] = useState('')
  const [city, setCity] = useState('')
  const [address, setAddress] = useState('')
  const [landmark, setLandmark] = useState('')
  const [instructions, setInstructions] = useState('')
  const [paymentMode, setPaymentMode] = useState<'PAYSTACK_TRANSFER' | 'PAYSTACK_ONLINE' | 'MANUAL_BANK_TRANSFER'>('PAYSTACK_TRANSFER')
  const [submitting, setSubmitting] = useState(false)
  const [order, setOrder] = useState<Order | null>(null)
  const [transferDetails, setTransferDetails] = useState<{ bankName?: string; accountName?: string; accountNumber?: string; expiresAt?: string } | null>(null)
  const [clientReference] = useState(makeClientReference)
  const [touched, setTouched] = useState<Record<string, boolean>>({})
  const [receiptUrl, setReceiptUrl] = useState('')
  const [receiptNote, setReceiptNote] = useState('')
  const [uploadingReceipt, setUploadingReceipt] = useState(false)

  useEffect(() => { api.get('/api/settings').then((d) => d && setSettings({ ...defaultSettings, ...d })).catch(() => {}) }, [])

  const deliveryFee = Number(settings.deliveryFee || 0)
  const total = subtotal + (Number.isFinite(deliveryFee) ? deliveryFee : 0)
  const phoneCheck = normalizeNgPhone(phone)
  const errors = useMemo(() => {
    const e: Record<string, string> = {}
    if (name.trim().length < 2) e.name = 'Enter your full name.'
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) e.email = 'Enter a valid email address.'
    if (!phoneCheck.ok) e.phone = 'Enter a valid Nigerian phone number (e.g. 07032835379 or +2347032835379).'
    if (!state.trim()) e.state = 'State is required.'
    if (!city.trim()) e.city = 'City is required.'
    if (address.trim().length < 8) e.address = 'Enter a full delivery address.'
    if (items.length === 0) e.cart = 'Your cart is empty.'
    return e
  }, [name, email, phone, state, city, address, items.length, phoneCheck.ok])

  const canSubmit = Object.keys(errors).length === 0 && !submitting
  const manualBankConfigured = Boolean(settings.bankName && settings.accountName && settings.accountNumber)

  const orderPayload = useMemo(() => ({
    customerName: name.trim(),
    customerEmail: email.trim(),
    customerPhone: phoneCheck.normalized,
    deliveryState: state.trim(),
    deliveryCity: city.trim(),
    deliveryAddress: address.trim(),
    landmark: landmark.trim(),
    deliveryInstructions: instructions.trim(),
    clientReference,
    paymentMode,
    items: items.map((item) => ({
      productId: item.product._id,
      name: item.product.name,
      image: item.product.images?.[0] || '',
      category: item.product.category,
      variantId: item.variantId || item.product._id,
      variantLabel: [item.selectedColor || item.product.color, item.selectedSize].filter(Boolean).join(' / '),
      color: item.selectedColor || item.product.color || '',
      size: item.selectedSize || '',
      unitPrice: item.product.discountPrice ?? item.product.price,
      quantity: item.quantity,
      lineTotal: (item.product.discountPrice ?? item.product.price) * item.quantity,
      productUrl: `/product/${item.product._id}`,
    })),
  }), [items, name, email, phone, state, city, address, landmark, instructions, clientReference, paymentMode, phoneCheck.normalized])

  const markTouched = (key: string) => setTouched((t) => ({ ...t, [key]: true }))
  const showErr = (key: string) => touched[key] && errors[key]

  const submit = async (e: React.FormEvent) => {
    e.preventDefault()
    setTouched({ name: true, email: true, phone: true, state: true, city: true, address: true })
    if (!canSubmit) { toast.error('Please fix the highlighted fields.'); return }
    if (paymentMode === 'MANUAL_BANK_TRANSFER' && !manualBankConfigured) {
      toast.error('Manual bank transfer is not configured. Please choose a Paystack option or contact support.')
      return
    }
    setSubmitting(true)
    try {
      const res = await api.post('/api/orders/create', orderPayload)
      const created: Order = res.order || res
      setOrder(created)
      clearCart()
      if (paymentMode === 'PAYSTACK_ONLINE') {
        const url = res.authorization_url || created.paystackAuthorizationUrl
        if (!url) throw new Error('Paystack checkout URL was not returned. Please try again.')
        toast.success('Redirecting to secure Paystack checkout...')
        window.location.href = url
        return
      }
      if (paymentMode === 'PAYSTACK_TRANSFER') {
        setTransferDetails(res.transfer || created.transferAccount || null)
        toast.success('Transfer details ready. Complete the exact transfer for automatic verification.')
      } else {
        toast.success('Order created. Complete your transfer and upload/send receipt for verification.')
      }
      window.scrollTo({ top: 0, behavior: 'smooth' })
    } catch (err: any) {
      toast.error(err?.message || 'Unable to start payment. Please try again.')
    } finally {
      setSubmitting(false)
    }
  }

  const copyAccount = async (value?: string) => {
    if (!value) return
    try { await navigator.clipboard.writeText(value); toast.success('Account number copied') } catch { toast.error('Could not copy account number') }
  }

  const refreshStatus = async () => {
    if (!order?.paymentReference) return
    try {
      const r = await api.get(`/api/orders/verify/${encodeURIComponent(order.paymentReference)}`)
      if (r?.order) setOrder(r.order)
      toast.success('Payment status refreshed.')
    } catch (e: any) { toast.error(e?.message || 'Could not refresh status') }
  }

  const submitReceipt = async () => {
    if (!order?._id || !receiptUrl) { toast.error('Upload a receipt image first.'); return }
    setUploadingReceipt(true)
    try {
      const res = await api.post(`/api/orders/${order._id}/receipt`, { receiptUrl, receiptNote, orderReference: order.orderReference })
      if (res?.order) setOrder((prev) => ({ ...(prev as Order), ...res.order }))
      toast.success('Receipt uploaded. Admin will verify your payment.')
    } catch (e: any) {
      toast.error(e?.message || 'Could not submit receipt.')
    } finally { setUploadingReceipt(false) }
  }

  const whatsappUrl = useMemo(() => {
    if (!order) return '#'
    const msg = buildWhatsAppOrderMessage({ settings, order, customerName: order.customerName, customerPhone: order.customerPhone, includeReceiptPrompt: order.paymentMethod === 'MANUAL_BANK_TRANSFER' })
    return buildWhatsAppUrl(getWhatsAppNumber(settings), msg)
  }, [order, settings])

  const activeTransfer = transferDetails || order?.transferAccount || null
  const paystackTransferReady = order?.paymentMethod === 'PAYSTACK_TRANSFER' && activeTransfer?.accountNumber

  const FieldError = ({ k }: { k: string }) => showErr(k) ? <p className="text-red-400 text-xs mt-2">{errors[k]}</p> : null

  return (
    <div className="min-h-screen bg-primary py-14 md:py-20 px-4">
      <div className="max-w-7xl mx-auto">
        <div className="mb-10 border-b border-gold/15 pb-8">
          <p className="font-cinzel text-[10px] tracking-[0.35em] uppercase text-gold mb-3">GOD&apos;S OWN STORE</p>
          <h1 className="font-cormorant text-4xl md:text-6xl text-textPrimary">Checkout</h1>
          <p className="text-textSecondary mt-3 max-w-2xl">Complete your details securely. No account required.</p>
        </div>

        {order ? (
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
            <div className="bg-surface border border-gold/20 p-6 md:p-8">
              <p className="font-cinzel text-xs tracking-widest uppercase text-gold mb-3">{order.paymentStatus === 'PAID' ? 'Payment Confirmed' : 'Order Created'}</p>
              <h2 className="font-cormorant text-3xl text-textPrimary mb-4">Order Reference: {order.orderReference}</h2>
              <div className="bg-primary/60 border border-gold/15 p-4 mb-6">
                <p className="text-textPrimary font-jost">Payment Status: <span className="text-gold font-semibold">{order.paymentStatus}</span></p>
                <p className="text-textSecondary text-sm mt-2">
                  {order.paymentMethod === 'PAYSTACK_ONLINE' && 'Complete your payment securely through Paystack. Your order will be confirmed automatically after successful payment verification.'}
                  {order.paymentMethod === 'PAYSTACK_TRANSFER' && 'Your bank transfer details are ready. Transfer the exact amount. Paystack will confirm automatically once received.'}
                  {order.paymentMethod === 'MANUAL_BANK_TRANSFER' && 'Your order is awaiting manual payment verification. Complete the transfer, then upload your receipt and/or send it on WhatsApp.'}
                </p>
              </div>

              {paystackTransferReady && (
                <div className="border-t border-gold/15 pt-5 mb-6">
                  <h3 className="font-cinzel text-xs tracking-widest uppercase text-gold mb-4">Paystack Bank Transfer Details</h3>
                  <div className="space-y-3 text-textSecondary">
                    <p><span className="text-textPrimary">Bank Name:</span> {activeTransfer?.bankName || 'Provided by Paystack'}</p>
                    <p><span className="text-textPrimary">Account Name:</span> {activeTransfer?.accountName || 'Paystack transfer account'}</p>
                    <div className="flex flex-wrap items-center gap-3">
                      <p><span className="text-textPrimary">Account Number:</span> <span className="text-gold text-lg font-semibold tracking-wide">{activeTransfer?.accountNumber}</span></p>
                      <button type="button" onClick={() => copyAccount(activeTransfer?.accountNumber)} className="inline-flex items-center gap-2 px-3 py-2 border border-gold/30 text-gold text-xs font-cinzel tracking-widest uppercase hover:bg-gold/10"><FaCopy size={12} /> Copy</button>
                    </div>
                    <p><span className="text-textPrimary">Amount to Transfer:</span> <span className="text-gold font-semibold">{formatPrice(order.total)}</span></p>
                    {activeTransfer?.expiresAt && <p><span className="text-textPrimary">Expires:</span> {new Date(activeTransfer.expiresAt).toLocaleString()}</p>}
                    <p><span className="text-textPrimary">Payment Reference:</span> <span className="font-mono text-xs">{order.paymentReference}</span></p>
                  </div>
                  <p className="text-textSecondary text-sm mt-5 leading-relaxed">Transfer the exact amount to this temporary Paystack account. Do not reuse an expired account.</p>
                  <div className="mt-4 flex gap-3 flex-wrap">
                    <button onClick={refreshStatus} className="px-4 py-3 border border-gold/30 text-gold font-cinzel text-xs tracking-widest uppercase hover:bg-gold/10">Refresh Payment Status</button>
                    <Link href={`/payment/callback?reference=${encodeURIComponent(order.paymentReference || '')}`} className="px-4 py-3 border border-gold/30 text-textPrimary font-cinzel text-xs tracking-widest uppercase hover:border-gold">Open Payment Status Page</Link>
                  </div>
                </div>
              )}

              {order.paymentMethod === 'MANUAL_BANK_TRANSFER' && (
                <div className="border-t border-gold/15 pt-5 mb-6">
                  <h3 className="font-cinzel text-xs tracking-widest uppercase text-gold mb-4">Manual Bank Transfer Details</h3>
                  {manualBankConfigured ? (
                    <div className="space-y-3 text-textSecondary">
                      <p><span className="text-textPrimary">Bank Name:</span> {settings.bankName}</p>
                      <p><span className="text-textPrimary">Account Name:</span> {settings.accountName}</p>
                      <div className="flex flex-wrap items-center gap-3">
                        <p><span className="text-textPrimary">Account Number:</span> <span className="text-gold text-lg font-semibold tracking-wide">{settings.accountNumber}</span></p>
                        <button type="button" onClick={() => copyAccount(settings.accountNumber)} className="inline-flex items-center gap-2 px-3 py-2 border border-gold/30 text-gold text-xs font-cinzel tracking-widest uppercase hover:bg-gold/10"><FaCopy size={12} /> Copy</button>
                      </div>
                      <p><span className="text-textPrimary">Amount to Transfer:</span> <span className="text-gold font-semibold">{formatPrice(order.total)}</span></p>
                    </div>
                  ) : <p className="text-amber-200 text-sm">Manual bank details are not configured in admin settings.</p>}

                  <div className="mt-6 bg-primary/40 border border-gold/15 p-4">
                    <p className="font-cinzel text-[10px] tracking-widest uppercase text-gold mb-3">Upload Transfer Receipt (Optional but Recommended)</p>
                    <CloudinaryUpload label="Payment Receipt" folder="receipts" accept="image/*" onUpload={(url) => setReceiptUrl(url)} />
                    {receiptUrl && <p className="text-green-400 text-xs mt-3 flex items-center gap-2"><FaCheckCircle /> Receipt uploaded. Submit it below.</p>}
                    <label className="block mt-4">
                      <span className="text-textSecondary text-sm">Receipt note (optional)</span>
                      <input value={receiptNote} onChange={(e) => setReceiptNote(e.target.value)} className="mt-2 w-full bg-primary border border-gold/20 px-4 py-3 text-textPrimary focus:outline-none focus:border-gold/60" placeholder="Transfer reference / sender name" />
                    </label>
                    <button type="button" disabled={!receiptUrl || uploadingReceipt || !!order.receiptUrl} onClick={submitReceipt} className="mt-4 w-full bg-gold text-buttonText py-3 font-cinzel text-xs tracking-widest uppercase hover:bg-gold-light transition-colors disabled:opacity-50">
                      {order.receiptUrl ? 'Receipt Submitted' : uploadingReceipt ? 'Submitting...' : 'Submit Receipt for Admin Verification'}
                    </button>
                    <p className="text-textSecondary text-xs mt-3">Uploading a receipt does not mark your order as paid. An admin must verify it.</p>
                  </div>
                </div>
              )}

              <div className="bg-[#1a1208] border border-gold/30 p-5">
                <p className="font-cinzel text-xs tracking-widest uppercase text-gold mb-3">WhatsApp Support</p>
                <p className="text-textSecondary text-sm leading-relaxed mb-4">WhatsApp support is optional. For automatic Paystack payments, verification is automatic. For manual transfer, send your receipt on WhatsApp after payment.</p>
                <a href={whatsappUrl} target="_blank" rel="noopener noreferrer" className="w-full inline-flex items-center justify-center gap-2 bg-[#25D366] text-white px-6 py-4 font-cinzel text-xs tracking-widest uppercase hover:bg-[#20BA5A] transition-colors"><FaWhatsapp size={18} /> {order.paymentMethod === 'MANUAL_BANK_TRANSFER' ? 'Send Payment Receipt on WhatsApp' : 'Contact Us on WhatsApp'}</a>
                <p className="text-textSecondary text-xs mt-3">Official WhatsApp: {WHATSAPP_NUMBER_DISPLAY}</p>
              </div>

              <div className="mt-6 flex flex-wrap gap-3">
                <Link href="/shop" className="px-6 py-3 border border-gold/30 text-textPrimary font-cinzel text-xs tracking-widest uppercase hover:border-gold hover:text-gold transition-colors">Continue Shopping</Link>
                <Link href="/cart" className="px-6 py-3 text-textSecondary hover:text-gold font-cinzel text-xs tracking-widest uppercase transition-colors">View Cart</Link>
              </div>
            </div>

            <div className="bg-surface border border-gold/20 p-6 md:p-8 h-fit lg:sticky lg:top-28">
              <h3 className="font-cinzel text-xs tracking-widest uppercase text-gold mb-4">Order Summary</h3>
              <div className="space-y-4">
                {order.items.map((item, i) => (
                  <div key={`${item.productId}-${i}`} className="flex gap-4 border-b border-gold/10 pb-4">
                    <div className="w-16 h-16 bg-secondary border border-gold/10 overflow-hidden flex-shrink-0">{item.image ? <img src={item.image} alt={item.name} className="w-full h-full object-cover" /> : null}</div>
                    <div className="flex-1 min-w-0">
                      <p className="text-textPrimary font-cormorant text-lg leading-tight">{item.name}</p>
                      {item.variantLabel && <p className="text-textSecondary text-xs mt-1">{item.variantLabel}</p>}
                      <p className="text-textSecondary text-xs mt-1">Qty {item.quantity} × {formatPrice(item.unitPrice)}</p>
                    </div>
                    <p className="text-gold text-sm">{formatPrice(item.lineTotal)}</p>
                  </div>
                ))}
              </div>
              <div className="mt-6 space-y-2 border-t border-gold/15 pt-4 text-sm">
                <div className="flex justify-between text-textSecondary"><span>Subtotal</span><span>{formatPrice(order.subtotal)}</span></div>
                <div className="flex justify-between text-textSecondary"><span>Delivery Fee</span><span>{formatPrice(order.deliveryFee)}</span></div>
                <div className="flex justify-between text-textPrimary text-lg font-cormorant pt-2"><span>Total</span><span className="text-gold">{formatPrice(order.total)}</span></div>
              </div>
              <div className="mt-6 text-sm text-textSecondary space-y-1">
                <p><span className="text-textPrimary">Name:</span> {order.customerName}</p>
                <p><span className="text-textPrimary">Email:</span> {order.customerEmail}</p>
                <p><span className="text-textPrimary">Phone:</span> {order.customerPhone}</p>
                {order.deliveryAddress && <p><span className="text-textPrimary">Address:</span> {order.deliveryAddress}</p>}
              </div>
            </div>
          </div>
        ) : (
          <div className="grid grid-cols-1 lg:grid-cols-[minmax(0,1.25fr)_minmax(320px,0.75fr)] gap-8 items-start">
            <form onSubmit={submit} className="bg-surface border border-gold/20 p-6 md:p-8" noValidate>
              <div className="flex items-center justify-between gap-4 mb-6">
                <h2 className="font-cinzel text-xs tracking-widest uppercase text-gold">Customer & Delivery Details</h2>
                <Link href="/cart" className="text-textSecondary hover:text-gold text-xs font-cinzel tracking-widest uppercase inline-flex items-center gap-2"><FaArrowLeft size={10} /> Back to Bag</Link>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="md:col-span-2">
                  <label className="block text-textSecondary text-sm mb-2">Full Name *</label>
                  <input value={name} onChange={(e) => setName(e.target.value)} onBlur={() => markTouched('name')} className="w-full bg-primary border border-gold/20 px-4 py-3 text-textPrimary focus:outline-none focus:border-gold/60" placeholder="Your full name" />
                  <FieldError k="name" />
                </div>
                <div>
                  <label className="block text-textSecondary text-sm mb-2">Email Address *</label>
                  <input type="email" value={email} onChange={(e) => setEmail(e.target.value)} onBlur={() => markTouched('email')} className="w-full bg-primary border border-gold/20 px-4 py-3 text-textPrimary focus:outline-none focus:border-gold/60" placeholder="you@example.com" />
                  <FieldError k="email" />
                </div>
                <div>
                  <label className="block text-textSecondary text-sm mb-2">Phone Number *</label>
                  <input value={phone} onChange={(e) => setPhone(e.target.value)} onBlur={() => markTouched('phone')} className="w-full bg-primary border border-gold/20 px-4 py-3 text-textPrimary focus:outline-none focus:border-gold/60" placeholder="07032835379 or +2347032835379" />
                  <FieldError k="phone" />
                </div>
                <div>
                  <label className="block text-textSecondary text-sm mb-2">State *</label>
                  <input value={state} onChange={(e) => setState(e.target.value)} onBlur={() => markTouched('state')} className="w-full bg-primary border border-gold/20 px-4 py-3 text-textPrimary focus:outline-none focus:border-gold/60" placeholder="e.g. Lagos" />
                  <FieldError k="state" />
                </div>
                <div>
                  <label className="block text-textSecondary text-sm mb-2">City *</label>
                  <input value={city} onChange={(e) => setCity(e.target.value)} onBlur={() => markTouched('city')} className="w-full bg-primary border border-gold/20 px-4 py-3 text-textPrimary focus:outline-none focus:border-gold/60" placeholder="e.g. Ikeja" />
                  <FieldError k="city" />
                </div>
                <div className="md:col-span-2">
                  <label className="block text-textSecondary text-sm mb-2">Full Delivery Address *</label>
                  <textarea value={address} onChange={(e) => setAddress(e.target.value)} onBlur={() => markTouched('address')} rows={3} className="w-full bg-primary border border-gold/20 px-4 py-3 text-textPrimary focus:outline-none focus:border-gold/60" placeholder="Street address, area" />
                  <FieldError k="address" />
                </div>
                <div>
                  <label className="block text-textSecondary text-sm mb-2">Landmark (optional)</label>
                  <input value={landmark} onChange={(e) => setLandmark(e.target.value)} className="w-full bg-primary border border-gold/20 px-4 py-3 text-textPrimary focus:outline-none focus:border-gold/60" placeholder="Near..." />
                </div>
                <div>
                  <label className="block text-textSecondary text-sm mb-2">Delivery Instructions (optional)</label>
                  <input value={instructions} onChange={(e) => setInstructions(e.target.value)} className="w-full bg-primary border border-gold/20 px-4 py-3 text-textPrimary focus:outline-none focus:border-gold/60" placeholder="Gate code, preferred time, etc." />
                </div>
              </div>

              <div className="mt-8 border-t border-gold/15 pt-6">
                <h3 className="font-cinzel text-xs tracking-widest uppercase text-gold mb-4">Payment Method</h3>
                <div className="space-y-3">
                  <label className={`block border p-4 cursor-pointer transition-colors ${paymentMode === 'PAYSTACK_ONLINE' ? 'border-gold bg-gold/5' : 'border-gold/20 bg-primary/40'}`}>
                    <div className="flex items-start gap-3">
                      <input type="radio" name="paymentMode" checked={paymentMode === 'PAYSTACK_ONLINE'} onChange={() => setPaymentMode('PAYSTACK_ONLINE')} className="mt-1" />
                      <div>
                        <p className="text-textPrimary font-cinzel text-xs tracking-widest uppercase flex items-center gap-2"><FaCreditCard className="text-gold" /> Pay Securely Online (Paystack)</p>
                        <p className="text-textSecondary text-sm mt-2">Card/bank/USSD channels enabled on your Paystack account. Automatically verified.</p>
                      </div>
                    </div>
                  </label>
                  <label className={`block border p-4 cursor-pointer transition-colors ${paymentMode === 'PAYSTACK_TRANSFER' ? 'border-gold bg-gold/5' : 'border-gold/20 bg-primary/40'}`}>
                    <div className="flex items-start gap-3">
                      <input type="radio" name="paymentMode" checked={paymentMode === 'PAYSTACK_TRANSFER'} onChange={() => setPaymentMode('PAYSTACK_TRANSFER')} className="mt-1" />
                      <div>
                        <p className="text-textPrimary font-cinzel text-xs tracking-widest uppercase flex items-center gap-2"><FaUniversity className="text-gold" /> Bank Transfer (Paystack, Auto-Verified)</p>
                        <p className="text-textSecondary text-sm mt-2">Receive a temporary Paystack transfer account for this order. Auto-verified on confirmation.</p>
                      </div>
                    </div>
                  </label>
                  <label className={`block border p-4 cursor-pointer transition-colors ${paymentMode === 'MANUAL_BANK_TRANSFER' ? 'border-gold bg-gold/5' : 'border-gold/20 bg-primary/40'}`}>
                    <div className="flex items-start gap-3">
                      <input type="radio" name="paymentMode" checked={paymentMode === 'MANUAL_BANK_TRANSFER'} onChange={() => setPaymentMode('MANUAL_BANK_TRANSFER')} className="mt-1" />
                      <div>
                        <p className="text-textPrimary font-cinzel text-xs tracking-widest uppercase">Direct Bank Transfer (Manual Verification)</p>
                        <p className="text-textSecondary text-sm mt-2">Use the store&apos;s configured bank account. You&apos;ll upload/send receipt; admin verifies before marking paid.</p>
                        {!manualBankConfigured && <p className="text-amber-300 text-xs mt-2">Store bank details are incomplete in admin settings. Use a Paystack option or configure bank details first.</p>}
                      </div>
                    </div>
                  </label>
                </div>
              </div>

              <button type="submit" disabled={!canSubmit || (paymentMode === 'MANUAL_BANK_TRANSFER' && !manualBankConfigured)} className="mt-6 w-full bg-gold text-buttonText py-4 font-cinzel text-xs tracking-widest uppercase hover:bg-gold-light transition-colors disabled:opacity-50 disabled:cursor-not-allowed">
                {submitting ? 'Processing...' : paymentMode === 'PAYSTACK_ONLINE' ? 'Pay Securely with Paystack' : paymentMode === 'PAYSTACK_TRANSFER' ? 'Get Paystack Transfer Details' : 'Place Manual Transfer Order'}
              </button>
              <p className="text-textSecondary text-xs mt-3 flex items-center gap-2"><FaLock className="text-gold" /> Secure server-side payment initialization. Card details are never stored on this website.</p>
            </form>

            <div className="bg-surface border border-gold/20 p-6 md:p-8 lg:sticky lg:top-28">
              <h2 className="font-cinzel text-xs tracking-widest uppercase text-gold mb-6">Order Summary</h2>
              {items.length === 0 ? (
                <div className="text-textSecondary"><p className="mb-4">Your cart is empty.</p><Link href="/shop" className="inline-flex px-6 py-3 bg-gold text-buttonText font-cinzel text-xs tracking-widest uppercase">Shop Now</Link></div>
              ) : (
                <>
                  <div className="space-y-4 max-h-[420px] overflow-y-auto pr-1">
                    {items.map((item) => {
                      const unit = item.product.discountPrice ?? item.product.price
                      return (
                        <div key={item.key} className="flex gap-4 border-b border-gold/10 pb-4">
                          <div className="w-16 h-16 bg-secondary border border-gold/10 overflow-hidden flex-shrink-0">{item.product.images?.[0] ? <img src={item.product.images[0]} alt={item.product.name} className="w-full h-full object-cover" /> : null}</div>
                          <div className="flex-1 min-w-0">
                            <p className="text-textPrimary font-cormorant text-lg leading-tight">{item.product.name}</p>
                            {(item.selectedColor || item.selectedSize) && <p className="text-textSecondary text-xs mt-1">{[item.selectedColor, item.selectedSize].filter(Boolean).join(' / ')}</p>}
                            <p className="text-textSecondary text-xs mt-1">Qty {item.quantity} × {formatPrice(unit)}</p>
                          </div>
                          <p className="text-gold text-sm">{formatPrice(unit * item.quantity)}</p>
                        </div>
                      )
                    })}
                  </div>
                  <div className="mt-6 space-y-2 border-t border-gold/15 pt-4 text-sm">
                    <div className="flex justify-between text-textSecondary"><span>Subtotal</span><span>{formatPrice(subtotal)}</span></div>
                    <div className="flex justify-between text-textSecondary"><span>Delivery Fee</span><span>{formatPrice(deliveryFee)}</span></div>
                    <div className="flex justify-between text-textPrimary text-lg font-cormorant pt-2"><span>Total</span><span className="text-gold">{formatPrice(total)}</span></div>
                  </div>
                  <p className="text-textSecondary text-xs mt-4">Delivery fee is configured by the store. Confirm total before payment.</p>
                </>
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  )
}
