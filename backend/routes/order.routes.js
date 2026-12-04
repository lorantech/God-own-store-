const express = require('express');
const crypto = require('crypto');
const Order = require('../models/Order');
const Product = require('../models/Product');
const Settings = require('../models/Settings');
const authMiddleware = require('../middleware/auth.middleware');

const router = express.Router();

const PAYMENT_STATUSES = ['PENDING', 'PROCESSING', 'PAID', 'FAILED', 'EXPIRED', 'REJECTED', 'REFUNDED', 'AWAITING_MANUAL_VERIFICATION'];
const ORDER_STATUSES = ['AWAITING_PAYMENT', 'AWAITING_MANUAL_VERIFICATION', 'PROCESSING', 'SHIPPED', 'DELIVERED', 'CANCELLED'];

function makeReference(prefix = 'GOS') {
  const d = new Date();
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  const rand = Math.random().toString(36).slice(2, 8).toUpperCase();
  return `${prefix}-${y}${m}${day}-${rand}`;
}

function cleanText(v, max = 500) { return String(v || '').trim().slice(0, max); }
function toMoney(n) { const v = Number(n); if (!Number.isFinite(v) || v < 0) return null; return Math.round(v); }
function getPaystackSecret() { return process.env.PAYSTACK_SECRET_KEY || ''; }
function getSiteUrl(req) {
  const env = (process.env.NEXT_PUBLIC_SITE_URL || process.env.SITE_URL || '').replace(/\/$/, '');
  if (env) return env;
  const proto = req.headers['x-forwarded-proto'] || 'https';
  const host = req.headers['x-forwarded-host'] || req.headers.host;
  return host ? `${proto}://${host}` : 'https://godownstore.com.ng';
}

async function paystackRequest(path, { method = 'GET', body } = {}) {
  const secret = getPaystackSecret();
  if (!secret) throw Object.assign(new Error('Paystack secret key is not configured on the server.'), { status: 500 });
  const res = await fetch(`https://api.paystack.co${path}`, {
    method,
    headers: { Authorization: `Bearer ${secret}`, 'Content-Type': 'application/json' },
    body: body ? JSON.stringify(body) : undefined,
  });
  const json = await res.json().catch(() => ({}));
  if (!res.ok || json.status === false) {
    const err = new Error(json?.message || `Paystack request failed (${res.status})`);
    err.status = 502;
    err.data = json;
    throw err;
  }
  return json;
}

async function buildOrderItems(rawItems) {
  const ids = [...new Set(rawItems.map((it) => cleanText(it.productId || it.variantId || it._id, 100)).filter(Boolean))];
  const products = await Product.find({ _id: { $in: ids } }).lean();
  const byId = new Map(products.map((p) => [String(p._id), p]));
  const items = [];
  for (const raw of rawItems) {
    const productId = cleanText(raw.productId || raw._id, 100);
    const quantity = Number(raw.quantity);
    if (!productId || !byId.has(productId)) throw Object.assign(new Error('One or more products are no longer available. Please refresh your cart.'), { status: 400 });
    if (!Number.isInteger(quantity) || quantity < 1 || quantity > 99) throw Object.assign(new Error('Invalid quantity for an item in your cart.'), { status: 400 });
    const product = byId.get(productId);
    if (product.published === false) throw Object.assign(new Error(`${product.name} is no longer available.`), { status: 400 });
    if (product.inStock === false) throw Object.assign(new Error(`${product.name} is currently out of stock.`), { status: 400 });
    const requestedColor = cleanText(raw.color || raw.selectedColor, 80);
    const requestedSize = cleanText(raw.size || raw.selectedSize, 80);
    const productColor = cleanText(product.color, 80);
    const productSize = cleanText(product.sizes, 80);
    if (requestedColor && productColor && requestedColor !== productColor) throw Object.assign(new Error(`Selected variant for ${product.name} is no longer available.`), { status: 400 });
    if (requestedSize && productSize && requestedSize !== productSize) throw Object.assign(new Error(`Selected size for ${product.name} is no longer available.`), { status: 400 });
    const unitPrice = toMoney(product.discountPrice ?? product.price);
    if (unitPrice === null) throw Object.assign(new Error(`Invalid price for ${product.name}.`), { status: 400 });
    const lineTotal = unitPrice * quantity;
    const variantLabelParts = [productColor || requestedColor, requestedSize || productSize].filter(Boolean);
    items.push({
      productId: String(product._id),
      name: cleanText(product.name, 200),
      image: Array.isArray(product.images) && product.images[0] ? cleanText(product.images[0], 1000) : '',
      category: cleanText(product.category, 120),
      variantId: String(product._id),
      variantLabel: variantLabelParts.join(' / '),
      color: productColor || requestedColor,
      size: requestedSize || '',
      unitPrice,
      quantity,
      lineTotal,
      productUrl: `/product/${product._id}`,
    });
  }
  return items;
}

async function computeTotals() {
  const settings = await Settings.findOne().lean();
  const configuredDeliveryFee = toMoney(settings?.deliveryFee);
  const deliveryFee = configuredDeliveryFee === null ? 0 : configuredDeliveryFee;
  return { settings, deliveryFee };
}

function paystackRef(orderReference) {
  return `PSK_${orderReference}_${Date.now().toString(36).toUpperCase()}`;
}

function mapPaystackStatus(data) {
  const s = String(data?.status || '').toLowerCase();
  if (s === 'success') return { paymentStatus: 'PAID', orderStatus: 'PROCESSING' };
  if (s === 'failed') return { paymentStatus: 'FAILED', orderStatus: 'AWAITING_PAYMENT' };
  if (s === 'abandoned') return { paymentStatus: 'FAILED', orderStatus: 'AWAITING_PAYMENT' };
  if (s === 'pending' || s === 'ongoing' || s === 'processing' || s === 'send_otp' || s === 'pay_offline' || s === 'open_url') return { paymentStatus: 'PROCESSING', orderStatus: 'AWAITING_PAYMENT' };
  return { paymentStatus: 'PENDING', orderStatus: 'AWAITING_PAYMENT' };
}

async function verifyAndApplyPaystack(reference, { source = 'verify' } = {}) {
  const order = await Order.findOne({ paymentReference: reference });
  if (!order) return { order: null, paystack: null, reason: 'order_not_found' };
  const json = await paystackRequest(`/transaction/verify/${encodeURIComponent(reference)}`);
  const data = json.data || {};
  const amountMatches = Number(data.amount) === Math.round(Number(order.total) * 100);
  const currencyMatches = String(data.currency || '').toUpperCase() === String(order.currency || 'NGN').toUpperCase();
  const refMatches = String(data.reference || '') === String(order.paymentReference || '');
  if (!refMatches || !amountMatches || !currencyMatches) {
    order.notes = [order.notes, `Paystack ${source} mismatch ref=${data.reference} amount=${data.amount} currency=${data.currency}`].filter(Boolean).join('\n');
    await order.save();
    return { order, paystack: data, reason: 'mismatch' };
  }

  if (String(data.status).toLowerCase() === 'success') {
    if (order.paymentStatus === 'PAID') return { order, paystack: data, reason: 'already_paid' };
    order.paymentStatus = 'PAID';
    order.orderStatus = order.orderStatus === 'AWAITING_PAYMENT' || order.orderStatus === 'AWAITING_MANUAL_VERIFICATION' ? 'PROCESSING' : order.orderStatus;
    order.paidAt = data.paid_at ? new Date(data.paid_at) : new Date();
    order.paymentConfirmedAt = new Date();
    order.paymentChannel = data.channel || order.paymentChannel;
    order.gatewayResponse = data.gateway_response || order.gatewayResponse;
    order.audit = order.audit || [];
    order.audit.push({ action: 'PAYSTACK_PAYMENT_VERIFIED', actor: source.startsWith('webhook') ? 'paystack-webhook' : 'admin', note: `Verified via ${source}. Channel: ${data.channel || 'unknown'}`, at: new Date(), meta: { reference, amount: data.amount, currency: data.currency } });
  } else {
    const mapped = mapPaystackStatus(data);
    // never downgrade a paid order
    if (order.paymentStatus !== 'PAID') {
      order.paymentStatus = mapped.paymentStatus;
      if (order.orderStatus !== 'PROCESSING' && order.orderStatus !== 'SHIPPED' && order.orderStatus !== 'DELIVERED' && order.orderStatus !== 'CANCELLED') {
        order.orderStatus = mapped.orderStatus;
      }
      order.audit = order.audit || [];
      order.audit.push({ action: 'PAYSTACK_STATUS_CHECKED', actor: source.startsWith('webhook') ? 'paystack-webhook' : 'admin', note: `Paystack status: ${data.status || 'unknown'} (${data.gateway_response || 'no gateway response'})`, at: new Date(), meta: { reference, status: data.status } });
    }
  }
  order.paymentAttempts.push({
    provider: 'PAYSTACK',
    method: order.paymentMethod,
    reference,
    status: data.status || '',
    amount: Number(data.amount || 0) / 100,
    currency: data.currency || order.currency,
    channel: data.channel || '',
    gatewayResponse: data.gateway_response || '',
    paidAt: data.paid_at ? new Date(data.paid_at) : undefined,
    raw: { id: data.id, status: data.status, source },
  });
  await order.save();
  return { order, paystack: data, reason: String(data.status).toLowerCase() === 'success' ? 'verified_paid' : 'checked_not_paid' };
}

function normalizeNgPhone(input) {
  const raw = String(input || '').trim();
  const digits = raw.replace(/[^\d+]/g, '');
  let n = digits;
  if (n.startsWith('+')) n = n.slice(1);
  if (n.startsWith('234')) n = n;
  else if (n.startsWith('0')) n = '234' + n.slice(1);
  else if (n.length === 10) n = '234' + n;
  // valid NG mobile: 234 + 10 digits (total 13) e.g. 2347032835379
  if (/^234\d{10}$/.test(n)) return { ok: true, value: n, display: '+' + n };
  // allow some landline/other NG numbers 234 + 8-10 digits
  if (/^234\d{8,10}$/.test(n)) return { ok: true, value: n, display: '+' + n };
  return { ok: false, value: raw };
}

async function createOrderBase(req, { paymentMethod, paymentProvider }) {
  const customerName = cleanText(req.body.customerName, 120);
  const customerEmail = cleanText(req.body.customerEmail, 160).toLowerCase();
  const phoneCheck = normalizeNgPhone(req.body.customerPhone);
  const customerPhone = phoneCheck.ok ? phoneCheck.display : cleanText(req.body.customerPhone, 40);
  const deliveryState = cleanText(req.body.deliveryState, 80);
  const deliveryCity = cleanText(req.body.deliveryCity, 80);
  const deliveryAddressLine = cleanText(req.body.deliveryAddress, 500);
  const landmark = cleanText(req.body.landmark, 160);
  const deliveryInstructions = cleanText(req.body.deliveryInstructions, 1000);
  const notes = cleanText(req.body.notes, 1000);
  const clientReference = cleanText(req.body.clientReference, 80);
  const rawItems = Array.isArray(req.body.items) ? req.body.items : [];

  if (!customerName || customerName.length < 2) throw Object.assign(new Error('Customer full name is required.'), { status: 400 });
  if (!customerEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(customerEmail)) throw Object.assign(new Error('A valid email address is required.'), { status: 400 });
  if (!phoneCheck.ok) throw Object.assign(new Error('Enter a valid Nigerian phone number (e.g. 07032835379 or +2347032835379).'), { status: 400 });
  if (!deliveryState) throw Object.assign(new Error('Delivery state is required.'), { status: 400 });
  if (!deliveryCity) throw Object.assign(new Error('Delivery city is required.'), { status: 400 });
  if (!deliveryAddressLine || deliveryAddressLine.length < 8) throw Object.assign(new Error('A full delivery address is required.'), { status: 400 });
  if (rawItems.length === 0) throw Object.assign(new Error('Your cart is empty.'), { status: 400 });
  if (rawItems.length > 100) throw Object.assign(new Error('Too many items in order.'), { status: 400 });

  const deliveryAddress = [deliveryAddressLine, landmark ? `Landmark: ${landmark}` : '', deliveryCity, deliveryState].filter(Boolean).join(', ');

  if (clientReference) {
    const existing = await Order.findOne({ clientReference, paymentMethod }).sort({ createdAt: -1 });
    if (existing && (Date.now() - new Date(existing.createdAt).getTime()) < 30 * 60 * 1000) {
      return { existing };
    }
  }

  const items = await buildOrderItems(rawItems);
  const subtotal = items.reduce((sum, it) => sum + it.lineTotal, 0);
  const { deliveryFee } = await computeTotals();
  const total = subtotal + deliveryFee;
  let orderReference = makeReference('GOS');
  for (let i = 0; i < 5; i++) {
    // eslint-disable-next-line no-await-in-loop
    const exists = await Order.findOne({ orderReference }).lean();
    if (!exists) break;
    orderReference = makeReference('GOS');
  }

  const order = await Order.create({
    orderReference,
    clientReference,
    customerName,
    customerEmail,
    customerPhone,
    deliveryState,
    deliveryCity,
    deliveryAddress,
    landmark,
    deliveryInstructions,
    items,
    subtotal,
    discount: 0,
    deliveryFee,
    total,
    currency: 'NGN',
    paymentMethod,
    paymentProvider,
    paymentStatus: 'PENDING',
    orderStatus: 'AWAITING_PAYMENT',
    notes,
    audit: [{ action: 'ORDER_CREATED', actor: 'customer', note: `Order created via ${paymentMethod}`, at: new Date() }],
  });
  return { order };
}

router.post('/create', async (req, res, next) => {
  try {
    const mode = cleanText(req.body.paymentMode || req.body.paymentMethod, 40).toUpperCase();
    if (mode === 'MANUAL_BANK_TRANSFER') {
      // optional fallback
      const base = await createOrderBase(req, { paymentMethod: 'MANUAL_BANK_TRANSFER', paymentProvider: 'MANUAL' });
      const order = base.existing || base.order;
      if (!base.existing) {
        order.paymentStatus = 'AWAITING_MANUAL_VERIFICATION';
        order.orderStatus = 'AWAITING_MANUAL_VERIFICATION';
        await order.save();
      }
      return res.status(base.existing ? 200 : 201).json({ order, mode: 'manual' });
    }

    if (mode !== 'PAYSTACK_TRANSFER' && mode !== 'PAYSTACK_ONLINE') {
      return res.status(400).json({ message: 'Select a valid payment method.' });
    }

    const base = await createOrderBase(req, { paymentMethod: mode, paymentProvider: 'PAYSTACK' });
    const order = base.existing || base.order;

    // If existing pending paystack order still has usable init data, reuse it.
    if (base.existing) {
      if (mode === 'PAYSTACK_ONLINE' && order.paystackAuthorizationUrl && order.paymentStatus !== 'PAID' && order.paymentStatus !== 'FAILED' && order.paymentStatus !== 'EXPIRED') {
        return res.status(200).json({ order, authorization_url: order.paystackAuthorizationUrl, access_code: order.paystackAccessCode, reference: order.paymentReference });
      }
      if (mode === 'PAYSTACK_TRANSFER' && order.transferAccount?.accountNumber && order.paymentStatus !== 'PAID' && order.paymentStatus !== 'FAILED' && order.paymentStatus !== 'EXPIRED') {
        const expiresAt = order.transferAccount?.expiresAt ? new Date(order.transferAccount.expiresAt).getTime() : null;
        if (!expiresAt || expiresAt > Date.now()) {
          return res.status(200).json({ order, transfer: order.transferAccount, reference: order.paymentReference });
        }
      }
    }

    const reference = paystackRef(order.orderReference);
    const amountKobo = Math.round(Number(order.total) * 100);
    const callbackUrl = `${(process.env.PAYSTACK_CALLBACK_URL || `${getSiteUrl(req)}/payment/callback`).replace(/\/$/, '')}?reference=${encodeURIComponent(reference)}`;

    if (mode === 'PAYSTACK_ONLINE') {
      const init = await paystackRequest('/transaction/initialize', {
        method: 'POST',
        body: {
          email: order.customerEmail,
          amount: amountKobo,
          currency: 'NGN',
          reference,
          callback_url: callbackUrl,
          metadata: {
            orderReference: order.orderReference,
            orderId: String(order._id),
            customerName: order.customerName,
            customerPhone: order.customerPhone,
            custom_fields: [
              { display_name: 'Order Reference', variable_name: 'order_reference', value: order.orderReference },
              { display_name: 'Customer Phone', variable_name: 'customer_phone', value: order.customerPhone },
            ],
          },
        },
      });
      order.paymentReference = reference;
      order.paystackAuthorizationUrl = init.data?.authorization_url || '';
      order.paystackAccessCode = init.data?.access_code || '';
      order.paymentStatus = 'PENDING';
      order.orderStatus = 'AWAITING_PAYMENT';
      order.paymentAttempts.push({ provider: 'PAYSTACK', method: mode, reference, status: 'initialized', amount: order.total, currency: 'NGN' });
      await order.save();
      return res.status(base.existing ? 200 : 201).json({ order, authorization_url: order.paystackAuthorizationUrl, access_code: order.paystackAccessCode, reference });
    }

    // PAYSTACK_TRANSFER (Pay with Transfer / bank_transfer charge)
    const charge = await paystackRequest('/charge', {
      method: 'POST',
      body: {
        email: order.customerEmail,
        amount: amountKobo,
        currency: 'NGN',
        reference,
        bank_transfer: { account_expires_at: new Date(Date.now() + 30 * 60 * 1000).toISOString() },
        metadata: {
          orderReference: order.orderReference,
          orderId: String(order._id),
          customerName: order.customerName,
          customerPhone: order.customerPhone,
        },
      },
    });
    const data = charge.data || {};
    order.paymentReference = reference;
    order.paymentStatus = 'PENDING';
    order.orderStatus = 'AWAITING_PAYMENT';
    order.transferAccount = {
      bankName: data.authorization?.receiver_bank || data.authorization?.bank_name || '',
      accountName: data.authorization?.receiver_bank_account?.account_name || data.authorization?.account_name || "Paystack / GOD'S OWN STORE",
      accountNumber: data.authorization?.transfer_reference ? (data.authorization?.account_number || data.authorization?.receiver_bank_account?.account_number || '') : (data.authorization?.account_number || ''),
      expiresAt: data.authorization?.account_expires_at ? new Date(data.authorization.account_expires_at) : (data.expires_at ? new Date(data.expires_at) : undefined),
    };
    // Some Paystack transfer responses place account details differently; keep raw-safe fallbacks.
    if (!order.transferAccount.accountNumber && data.account_number) order.transferAccount.accountNumber = data.account_number;
    if (!order.transferAccount.bankName && data.bank?.name) order.transferAccount.bankName = data.bank.name;
    if (!order.transferAccount.accountName && data.account_name) order.transferAccount.accountName = data.account_name;

    order.paymentAttempts.push({ provider: 'PAYSTACK', method: mode, reference, status: data.status || 'pending', amount: order.total, currency: 'NGN', raw: { status: data.status } });
    await order.save();
    return res.status(base.existing ? 200 : 201).json({ order, transfer: order.transferAccount, reference, display_text: data.display_text || '' });
  } catch (error) {
    next(error);
  }
});

function sanitizeOrder(order) {
  if (!order) return order;
  const o = order.toObject ? order.toObject() : { ...order };
  return {
    _id: o._id,
    orderReference: o.orderReference,
    customerName: o.customerName,
    customerEmail: o.customerEmail,
    customerPhone: o.customerPhone,
    deliveryState: o.deliveryState || '',
    deliveryCity: o.deliveryCity || '',
    deliveryAddress: o.deliveryAddress,
    landmark: o.landmark || '',
    deliveryInstructions: o.deliveryInstructions,
    items: o.items || [],
    subtotal: o.subtotal,
    discount: o.discount || 0,
    deliveryFee: o.deliveryFee,
    total: o.total,
    currency: o.currency,
    paymentMethod: o.paymentMethod,
    paymentProvider: o.paymentProvider,
    paymentReference: o.paymentReference,
    transferAccount: o.transferAccount || null,
    paymentStatus: o.paymentStatus,
    orderStatus: o.orderStatus,
    paidAt: o.paidAt,
    paymentConfirmedAt: o.paymentConfirmedAt,
    paymentChannel: o.paymentChannel,
    gatewayResponse: o.gatewayResponse,
    receiptUrl: o.receiptUrl || '',
    receiptUploadedAt: o.receiptUploadedAt || null,
    receiptNote: o.receiptNote || '',
    createdAt: o.createdAt,
    updatedAt: o.updatedAt,
  };
}

router.get('/verify/:reference', async (req, res, next) => {
  try {
    const reference = cleanText(req.params.reference, 120);
    if (!reference) return res.status(400).json({ message: 'Reference is required.' });
    const result = await verifyAndApplyPaystack(reference, { source: 'callback' });
    if (!result.order) return res.status(404).json({ message: 'Order not found for this payment reference.' });
    res.json({ order: sanitizeOrder(result.order), paystack: { status: result.paystack?.status, gateway_response: result.paystack?.gateway_response, channel: result.paystack?.channel, amount: result.paystack?.amount, currency: result.paystack?.currency, reference: result.paystack?.reference }, reason: result.reason });
  } catch (error) {
    next(error);
  }
});

// Public order lookup by reference (for callback page refresh)
router.get('/public/:orderReference', async (req, res, next) => {
  try {
    const orderReference = cleanText(req.params.orderReference, 80);
    const order = await Order.findOne({ orderReference }).lean();
    if (!order) return res.status(404).json({ message: 'Order not found.' });
    res.json(sanitizeOrder(order));
  } catch (error) { next(error); }
});

// Admin
router.get('/', authMiddleware, async (req, res, next) => {
  try {
    const q = cleanText(req.query.q, 120);
    const filter = {};
    if (q) {
      filter.$or = [
        { orderReference: { $regex: q, $options: 'i' } },
        { customerName: { $regex: q, $options: 'i' } },
        { customerPhone: { $regex: q, $options: 'i' } },
        { customerEmail: { $regex: q, $options: 'i' } },
        { paymentReference: { $regex: q, $options: 'i' } },
      ];
    }
    if (PAYMENT_STATUSES.includes(req.query.paymentStatus)) filter.paymentStatus = req.query.paymentStatus;
    if (ORDER_STATUSES.includes(req.query.orderStatus)) filter.orderStatus = req.query.orderStatus;
    const orders = await Order.find(filter).sort({ createdAt: -1, _id: -1 }).limit(200).lean();
    res.json(orders);
  } catch (error) { next(error); }
});

router.get('/:id', authMiddleware, async (req, res, next) => {
  try {
    const order = await Order.findById(req.params.id).lean();
    if (!order) return res.status(404).json({ message: 'Order not found.' });
    res.json(order);
  } catch (error) { next(error); }
});

router.patch('/:id/status', authMiddleware, async (req, res, next) => {
  try {
    const order = await Order.findById(req.params.id);
    if (!order) return res.status(404).json({ message: 'Order not found.' });
    if (req.body.orderStatus !== undefined) {
      if (!ORDER_STATUSES.includes(req.body.orderStatus)) return res.status(400).json({ message: 'Invalid order status.' });
      order.orderStatus = req.body.orderStatus;
      order.audit = order.audit || [];
      order.audit.push({ action: 'ORDER_STATUS_UPDATED', actor: 'admin', actorId: String(req.admin?.id || ''), note: `Order status set to ${req.body.orderStatus}`, at: new Date() });
    }
    if (req.body.paymentStatus !== undefined) {
      // manual override only for manual bank transfer or admin reconciliation; never fake Paystack verification
      if (!PAYMENT_STATUSES.includes(req.body.paymentStatus)) return res.status(400).json({ message: 'Invalid payment status.' });
      if (order.paymentProvider === 'PAYSTACK' && req.body.paymentStatus === 'PAID') {
        return res.status(400).json({ message: 'Paystack-paid status must come from verified Paystack confirmation (use Verify Paystack Payment).' });
      }
      order.paymentStatus = req.body.paymentStatus;
      if (req.body.paymentStatus === 'PAID') { order.paidAt = order.paidAt || new Date(); order.paymentConfirmedAt = order.paymentConfirmedAt || new Date(); }
      order.audit = order.audit || [];
      order.audit.push({ action: 'PAYMENT_STATUS_UPDATED', actor: 'admin', actorId: String(req.admin?.id || ''), note: `Payment status set to ${req.body.paymentStatus}`, at: new Date() });
    }
    if (req.body.notes !== undefined) order.notes = cleanText(req.body.notes, 2000);
    await order.save();
    res.json(order);
  } catch (error) { next(error); }
});

router.post('/:id/requery', authMiddleware, async (req, res, next) => {
  try {
    const order = await Order.findById(req.params.id).lean();
    if (!order) return res.status(404).json({ message: 'Order not found.' });
    if (order.paymentProvider !== 'PAYSTACK') return res.status(400).json({ message: 'This order is not a Paystack order.' });
    if (!order.paymentReference) return res.status(400).json({ message: 'No Paystack reference for this order.' });
    const result = await verifyAndApplyPaystack(order.paymentReference, { source: 'admin-requery' });
    res.json({ order: result.order, reason: result.reason, paystack: { status: result.paystack?.status, gateway_response: result.paystack?.gateway_response, channel: result.paystack?.channel, reference: result.paystack?.reference } });
  } catch (error) { next(error); }
});

router.post('/:id/manual-paystack-verify', authMiddleware, async (req, res, next) => {
  try {
    const order = await Order.findById(req.params.id);
    if (!order) return res.status(404).json({ message: 'Order not found.' });
    if (order.paymentProvider !== 'PAYSTACK') return res.status(400).json({ message: 'Manual Paystack verification is only for Paystack orders.' });
    if (order.paymentStatus === 'PAID') return res.json({ order, reason: 'already_paid' });
    const reference = cleanText(req.body.reference, 120) || order.paymentReference;
    if (!reference) return res.status(400).json({ message: 'No Paystack reference found for this order.' });
    if (reference !== order.paymentReference) {
      return res.status(400).json({ message: 'Reference does not match this order\'s Paystack reference.' });
    }
    const result = await verifyAndApplyPaystack(reference, { source: 'admin-manual-verify' });
    if (!result.order) return res.status(404).json({ message: 'Order not found for this payment reference.' });
    res.json({ order: result.order, reason: result.reason, paystack: { status: result.paystack?.status, gateway_response: result.paystack?.gateway_response, channel: result.paystack?.channel, reference: result.paystack?.reference, amount: result.paystack?.amount, currency: result.paystack?.currency } });
  } catch (error) { next(error); }
});



router.post('/:id/receipt', async (req, res, next) => {
  try {
    const order = await Order.findById(req.params.id);
    if (!order) return res.status(404).json({ message: 'Order not found.' });
    const orderReference = cleanText(req.body.orderReference, 80);
    if (orderReference && orderReference !== order.orderReference) {
      return res.status(400).json({ message: 'Order reference does not match.' });
    }
    if (order.paymentMethod !== 'MANUAL_BANK_TRANSFER') {
      return res.status(400).json({ message: 'Receipt upload is only available for manual bank transfer orders.' });
    }
    if (order.paymentStatus === 'PAID') return res.status(400).json({ message: 'This order is already paid.' });
    const receiptUrl = cleanText(req.body.receiptUrl, 2000);
    const receiptNote = cleanText(req.body.receiptNote, 500);
    if (!receiptUrl || !/^https?:\/\//i.test(receiptUrl)) return res.status(400).json({ message: 'A valid receipt URL is required.' });
    order.receiptUrl = receiptUrl;
    order.receiptUploadedAt = new Date();
    order.receiptNote = receiptNote;
    order.audit.push({ action: 'RECEIPT_UPLOADED', actor: 'customer', note: receiptNote || 'Receipt uploaded', at: new Date() });
    await order.save();
    res.json({ order: sanitizeOrder(order) });
  } catch (error) { next(error); }
});

router.post('/:id/confirm-transfer', authMiddleware, async (req, res, next) => {
  try {
    const order = await Order.findById(req.params.id);
    if (!order) return res.status(404).json({ message: 'Order not found.' });
    if (order.paymentProvider === 'PAYSTACK') return res.status(400).json({ message: 'Paystack orders are confirmed automatically by Paystack verification.' });
    if (order.paymentStatus === 'PAID') return res.status(400).json({ message: 'Order is already marked as paid.' });
    order.paymentStatus = 'PAID';
    order.orderStatus = 'PROCESSING';
    order.paidAt = new Date();
    order.paymentConfirmedAt = new Date();
    order.paymentChannel = 'manual_bank_transfer';
    order.gatewayResponse = 'Manually verified by admin';
    order.audit.push({ action: 'MANUAL_PAYMENT_CONFIRMED', actor: 'admin', actorId: String(req.admin?.id || ''), note: cleanText(req.body.note, 500) || 'Bank transfer confirmed by admin', at: new Date() });
    await order.save();
    res.json(order);
  } catch (error) { next(error); }
});

router.post('/:id/reject-transfer', authMiddleware, async (req, res, next) => {
  try {
    const order = await Order.findById(req.params.id);
    if (!order) return res.status(404).json({ message: 'Order not found.' });
    if (order.paymentProvider === 'PAYSTACK') return res.status(400).json({ message: 'Paystack orders cannot be manually rejected this way.' });
    if (order.paymentStatus === 'PAID') return res.status(400).json({ message: 'Paid orders cannot be rejected.' });
    const note = cleanText(req.body.note, 500);
    if (!note) return res.status(400).json({ message: 'A rejection reason is required.' });
    order.paymentStatus = 'REJECTED';
    order.orderStatus = 'AWAITING_MANUAL_VERIFICATION';
    order.gatewayResponse = 'Manual transfer rejected';
    order.audit.push({ action: 'MANUAL_PAYMENT_REJECTED', actor: 'admin', actorId: String(req.admin?.id || ''), note, at: new Date() });
    await order.save();
    res.json(order);
  } catch (error) { next(error); }
});

module.exports = router;
module.exports.verifyAndApplyPaystack = verifyAndApplyPaystack;
