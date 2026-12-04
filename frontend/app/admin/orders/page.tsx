'use client';

import { useEffect, useMemo, useState } from 'react';
import { useAdminAuth } from '@/context/AdminAuthContext';
import { api } from '@/lib/api';
import { Order } from '@/types';
import { formatPrice } from '@/lib/utils';
import toast from 'react-hot-toast';

const PAYMENT = ['PENDING', 'PROCESSING', 'PAID', 'FAILED', 'EXPIRED', 'REJECTED', 'REFUNDED', 'AWAITING_MANUAL_VERIFICATION'] as const;
const STATUS = ['AWAITING_PAYMENT', 'AWAITING_MANUAL_VERIFICATION', 'PROCESSING', 'SHIPPED', 'DELIVERED', 'CANCELLED'] as const;

export default function AdminOrders() {
  const { token } = useAdminAuth();
  const [orders, setOrders] = useState<Order[]>([]);
  const [loading, setLoading] = useState(true);
  const [q, setQ] = useState('');
  const [paymentFilter, setPaymentFilter] = useState<string>('ALL');
  const [selected, setSelected] = useState<Order | null>(null);
  const [saving, setSaving] = useState(false);
  const [rejectReason, setRejectReason] = useState('');

  const load = async () => {
    setLoading(true);
    try {
      const data = await api.get('/api/orders', token || undefined);
      setOrders(Array.isArray(data) ? data : []);
    } catch (e: any) {
      toast.error(e?.message || 'Failed to load orders');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { if (token) load(); }, [token]);

  const filtered = useMemo(() => {
    const s = q.trim().toLowerCase();
    return orders.filter((o) => {
      const matchQ = !s || [o.orderReference, o.customerName, o.customerPhone, o.customerEmail, o.paymentReference].some((v) => (v || '').toLowerCase().includes(s));
      const matchP = paymentFilter === 'ALL' || o.paymentStatus === paymentFilter;
      return matchQ && matchP;
    });
  }, [orders, q, paymentFilter]);

  const upsert = (updated: Order) => {
    setOrders((prev) => prev.map((o) => o._id === updated._id ? updated : o));
    setSelected((prev) => prev && prev._id === updated._id ? updated : prev);
  };

  const updateOrder = async (id: string, patch: Partial<Pick<Order, 'paymentStatus' | 'orderStatus'>>) => {
    setSaving(true);
    try {
      const updated = await api.patch(`/api/orders/${id}/status`, patch, token || '');
      upsert(updated);
      toast.success('Order updated');
    } catch (e: any) {
      toast.error(e?.message || 'Failed to update order');
    } finally { setSaving(false); }
  };

  const requery = async (id: string) => {
    setSaving(true);
    try {
      const res = await api.post(`/api/orders/${id}/requery`, {}, token || '');
      upsert(res.order || res);
      const status = res?.paystack?.status || res?.order?.paymentStatus || 'checked';
      toast.success(`Paystack checked: ${status}`);
    } catch (e: any) { toast.error(e?.message || 'Requery failed'); }
    finally { setSaving(false); }
  };

  const manualVerifyPaystack = async (id: string) => {
    if (!confirm('Verify this Paystack transaction now? The order will only be marked PAID if Paystack confirms success for the matching reference/amount.')) return;
    setSaving(true);
    try {
      const res = await api.post(`/api/orders/${id}/manual-paystack-verify`, {}, token || '');
      upsert(res.order || res);
      const reason = res?.reason;
      if (res?.order?.paymentStatus === 'PAID') toast.success('Paystack payment verified. Order marked PAID.');
      else toast.success(`Paystack checked: ${res?.paystack?.status || reason || 'not paid'}`);
    } catch (e: any) { toast.error(e?.message || 'Manual Paystack verification failed'); }
    finally { setSaving(false); }
  };

  const confirmTransfer = async (id: string) => {
    if (!confirm('Confirm this manual bank transfer as PAID? Only do this after verifying funds.')) return;
    setSaving(true);
    try {
      const updated = await api.post(`/api/orders/${id}/confirm-transfer`, {}, token || '');
      upsert(updated);
      toast.success('Manual transfer confirmed as paid.');
    } catch (e: any) { toast.error(e?.message || 'Could not confirm transfer'); }
    finally { setSaving(false); }
  };

  const rejectTransfer = async (id: string) => {
    if (!rejectReason.trim()) { toast.error('Enter a rejection reason first.'); return; }
    setSaving(true);
    try {
      const updated = await api.post(`/api/orders/${id}/reject-transfer`, { note: rejectReason.trim() }, token || '');
      upsert(updated);
      setRejectReason('');
      toast.success('Transfer rejected.');
    } catch (e: any) { toast.error(e?.message || 'Could not reject transfer'); }
    finally { setSaving(false); }
  };

  const counts = useMemo(() => ({
    total: orders.length,
    pending: orders.filter((o) => ['PENDING', 'PROCESSING', 'AWAITING_MANUAL_VERIFICATION'].includes(o.paymentStatus)).length,
    paid: orders.filter((o) => o.paymentStatus === 'PAID').length,
    failed: orders.filter((o) => ['FAILED', 'EXPIRED', 'REJECTED'].includes(o.paymentStatus)).length,
  }), [orders]);

  return (
    <div>
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-6">
        <div>
          <h1 className="font-cormorant text-4xl text-textPrimary mb-2">Orders & Payments</h1>
          <p className="font-cinzel text-xs tracking-widest uppercase text-gold">Paystack auto-verification + manual transfer verification</p>
        </div>
        <button onClick={load} className="px-4 py-2 border border-gold/30 text-gold font-cinzel text-xs tracking-widest uppercase hover:bg-gold/10">Refresh</button>
      </div>

      <div className="grid grid-cols-2 md:grid-cols-4 gap-3 mb-6">
        {[['Total', counts.total], ['Pending/Processing', counts.pending], ['Paid', counts.paid], ['Failed/Expired', counts.failed]].map(([label, value]) => (
          <div key={String(label)} className="bg-surface border border-gold/20 p-4">
            <p className="font-cinzel text-[10px] tracking-widest uppercase text-textSecondary">{label}</p>
            <p className="text-textPrimary text-2xl font-cormorant mt-1">{value as number}</p>
          </div>
        ))}
      </div>

      <div className="bg-surface border border-gold/20 p-4 mb-4 grid grid-cols-1 md:grid-cols-[1fr_auto] gap-3">
        <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search order ref, customer, phone, email, Paystack reference..." className="w-full bg-primary border border-gold/20 px-4 py-3 text-textPrimary focus:outline-none focus:border-gold/60" />
        <select value={paymentFilter} onChange={(e) => setPaymentFilter(e.target.value)} className="bg-primary border border-gold/20 px-4 py-3 text-textPrimary">
          {['ALL', ...PAYMENT].map((s) => <option key={s} value={s}>{s === 'ALL' ? 'All Payments' : s}</option>)}
        </select>
      </div>

      <div className="grid grid-cols-1 xl:grid-cols-[1.2fr_0.8fr] gap-6">
        <div className="bg-surface border border-gold/20 overflow-x-auto">
          {loading ? <p className="p-6 text-textSecondary">Loading orders...</p> : filtered.length === 0 ? <p className="p-6 text-textSecondary">No orders found.</p> : (
            <table className="w-full min-w-[920px]">
              <thead className="border-b border-gold/20">
                <tr>{['Reference', 'Customer', 'Total', 'Method', 'Payment', 'Order Status', 'Date'].map((h) => (<th key={h} className="text-left p-3 font-cinzel text-[10px] tracking-widest uppercase text-gold">{h}</th>))}</tr>
              </thead>
              <tbody>
                {filtered.map((o) => (
                  <tr key={o._id} onClick={() => { setSelected(o); setRejectReason(''); }} className={`border-b border-gold/10 cursor-pointer hover:bg-primary/40 ${selected?._id === o._id ? 'bg-primary/50' : ''}`}>
                    <td className="p-3 text-textPrimary font-mono text-xs"><div>{o.orderReference}</div><div className="text-textSecondary">{o.paymentReference || '—'}</div></td>
                    <td className="p-3 text-textSecondary"><div>{o.customerName}</div><div className="text-xs">{o.customerPhone}</div><div className="text-xs">{o.customerEmail || ''}</div></td>
                    <td className="p-3 text-gold whitespace-nowrap">{formatPrice(o.total)}</td>
                    <td className="p-3 text-textSecondary text-xs">{o.paymentMethod}</td>
                    <td className="p-3"><span className={`text-[10px] font-cinzel tracking-widest uppercase px-2 py-1 border ${o.paymentStatus === 'PAID' ? 'text-green-400 border-green-400/30' : ['FAILED','EXPIRED','REJECTED'].includes(o.paymentStatus) ? 'text-red-400 border-red-400/30' : 'text-amber-300 border-amber-300/30'}`}>{o.paymentStatus}</span></td>
                    <td className="p-3 text-textSecondary text-xs">{o.orderStatus.replace(/_/g, ' ')}</td>
                    <td className="p-3 text-textSecondary text-xs whitespace-nowrap">{new Date(o.createdAt).toLocaleString()}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>

        <div className="bg-surface border border-gold/20 p-5 min-h-[220px]">
          {!selected ? <p className="text-textSecondary">Select an order to view details, verify manual transfers, or reconcile Paystack payments.</p> : (
            <div className="space-y-4">
              <div>
                <p className="font-cinzel text-[10px] tracking-widest uppercase text-gold">Order / Transaction</p>
                <p className="text-textPrimary font-mono text-sm mt-1">{selected.orderReference}</p>
                <p className="text-textSecondary text-sm mt-2">{selected.customerName} · {selected.customerPhone}</p>
                {selected.customerEmail && <p className="text-textSecondary text-sm">{selected.customerEmail}</p>}
                {selected.deliveryAddress && <p className="text-textSecondary text-sm mt-1">{selected.deliveryAddress}</p>}
                {selected.deliveryInstructions && <p className="text-textSecondary text-xs mt-1">Instructions: {selected.deliveryInstructions}</p>}
              </div>

              <div className="text-xs text-textSecondary space-y-1 border-t border-gold/10 pt-3">
                <p><span className="text-textPrimary">Provider:</span> {selected.paymentProvider || '—'}</p>
                <p><span className="text-textPrimary">Method:</span> {selected.paymentMethod}</p>
                <p><span className="text-textPrimary">Paystack Ref:</span> <span className="font-mono break-all">{selected.paymentReference || '—'}</span></p>
                <p><span className="text-textPrimary">Channel:</span> {selected.paymentChannel || '—'}</p>
                <p><span className="text-textPrimary">Paid At:</span> {selected.paymentConfirmedAt ? new Date(selected.paymentConfirmedAt).toLocaleString() : '—'}</p>
              </div>

              <div className="border-t border-gold/10 pt-4 space-y-2 max-h-56 overflow-y-auto">
                {selected.items.map((it, i) => (
                  <div key={i} className="flex justify-between gap-3 text-sm border-b border-gold/5 pb-2">
                    <div className="min-w-0"><p className="text-textPrimary truncate">{it.name}</p><p className="text-textSecondary text-xs">{it.variantLabel || 'No variant'} · Qty {it.quantity}</p></div>
                    <p className="text-gold whitespace-nowrap">{formatPrice(it.lineTotal)}</p>
                  </div>
                ))}
              </div>

              <div className="text-sm text-textSecondary border-t border-gold/10 pt-3 space-y-1">
                <div className="flex justify-between"><span>Subtotal</span><span>{formatPrice(selected.subtotal)}</span></div>
                <div className="flex justify-between"><span>Delivery</span><span>{formatPrice(selected.deliveryFee)}</span></div>
                <div className="flex justify-between text-textPrimary font-cormorant text-lg"><span>Total</span><span className="text-gold">{formatPrice(selected.total)}</span></div>
              </div>

              {selected.paymentMethod === 'MANUAL_BANK_TRANSFER' && (
                <div className="border-t border-gold/10 pt-4 space-y-3">
                  <p className="font-cinzel text-[10px] tracking-widest uppercase text-gold">Manual Transfer Verification</p>
                  {selected.receiptUrl ? (
                    <div className="space-y-2">
                      <a href={selected.receiptUrl} target="_blank" rel="noopener noreferrer" className="text-gold underline text-sm break-all">View uploaded receipt</a>
                      {selected.receiptNote && <p className="text-textSecondary text-xs">Receipt note: {selected.receiptNote}</p>}
                      {selected.receiptUploadedAt && <p className="text-textSecondary text-xs">Uploaded: {new Date(selected.receiptUploadedAt).toLocaleString()}</p>}
                    </div>
                  ) : <p className="text-textSecondary text-xs">No receipt uploaded yet.</p>}

                  {selected.paymentProvider !== 'PAYSTACK' && selected.paymentStatus !== 'PAID' && (
                    <div className="space-y-2">
                      <button disabled={saving} onClick={() => confirmTransfer(selected._id)} className="w-full px-4 py-3 bg-green-700/80 text-white font-cinzel text-xs tracking-widest uppercase hover:bg-green-700 disabled:opacity-50">Confirm Transfer as Paid</button>
                      <textarea value={rejectReason} onChange={(e) => setRejectReason(e.target.value)} placeholder="Rejection reason (required to reject)" className="w-full bg-primary border border-gold/20 px-3 py-2 text-textPrimary text-sm" rows={2} />
                      <button disabled={saving} onClick={() => rejectTransfer(selected._id)} className="w-full px-4 py-3 border border-red-400/40 text-red-300 font-cinzel text-xs tracking-widest uppercase hover:bg-red-500/10 disabled:opacity-50">Reject Transfer</button>
                    </div>
                  )}
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 border-t border-gold/10 pt-4">
                <label className="text-xs text-textSecondary"><span className="block font-cinzel tracking-widest uppercase text-gold mb-2">Payment Status</span>
                  <select value={selected.paymentStatus} disabled={saving} onChange={(e) => updateOrder(selected._id, { paymentStatus: e.target.value as Order['paymentStatus'] })} className="w-full bg-primary border border-gold/20 px-3 py-2 text-textPrimary">{PAYMENT.map((s) => <option key={s} value={s}>{s}</option>)}</select>
                </label>
                <label className="text-xs text-textSecondary"><span className="block font-cinzel tracking-widest uppercase text-gold mb-2">Order Status</span>
                  <select value={selected.orderStatus} disabled={saving} onChange={(e) => updateOrder(selected._id, { orderStatus: e.target.value as Order['orderStatus'] })} className="w-full bg-primary border border-gold/20 px-3 py-2 text-textPrimary">{STATUS.map((s) => <option key={s} value={s}>{s.replace(/_/g, ' ')}</option>)}</select>
                </label>
              </div>

              {selected.paymentProvider === 'PAYSTACK' && selected.paymentReference && (
                <div className="space-y-2 border-t border-gold/10 pt-4">
                  <p className="font-cinzel text-[10px] tracking-widest uppercase text-gold">Paystack Manual Verification</p>
                  <p className="text-xs text-textSecondary">Use this when a customer paid but webhook/callback did not update. It verifies the transaction reference with Paystack before marking PAID.</p>
                  <button disabled={saving} onClick={() => manualVerifyPaystack(selected._id)} className="w-full px-4 py-3 bg-gold text-buttonText font-cinzel text-xs tracking-widest uppercase hover:bg-gold-light disabled:opacity-50">Verify Paystack Payment</button>
                  <button disabled={saving} onClick={() => requery(selected._id)} className="w-full px-4 py-3 border border-gold/30 text-gold font-cinzel text-xs tracking-widest uppercase hover:bg-gold/10 disabled:opacity-50">Re-query Paystack Status</button>
                </div>
              )}

              {Array.isArray(selected.audit) && selected.audit.length > 0 && (
                <div className="border-t border-gold/10 pt-4">
                  <p className="font-cinzel text-[10px] tracking-widest uppercase text-gold mb-2">Audit Trail</p>
                  <div className="space-y-2 max-h-40 overflow-y-auto">
                    {selected.audit.slice().reverse().map((a, i) => (
                      <div key={i} className="text-xs text-textSecondary border-b border-gold/5 pb-2">
                        <p className="text-textPrimary">{a.action}</p>
                        <p>{a.note || ''}</p>
                        <p>{a.actor || 'system'}{a.at ? ` · ${new Date(a.at).toLocaleString()}` : ''}</p>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              <p className="text-xs text-textSecondary">Paystack orders are marked PAID only by verified Paystack confirmation/webhook. Manual transfers require admin confirmation and are audited.</p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
