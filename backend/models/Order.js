const mongoose = require('mongoose');

const OrderItemSchema = new mongoose.Schema({
  productId: { type: String, required: true },
  name: { type: String, required: true },
  image: { type: String, default: '' },
  category: { type: String, default: '' },
  variantId: { type: String, default: '' },
  variantLabel: { type: String, default: '' },
  color: { type: String, default: '' },
  size: { type: String, default: '' },
  unitPrice: { type: Number, required: true },
  quantity: { type: Number, required: true, min: 1 },
  lineTotal: { type: Number, required: true },
  productUrl: { type: String, default: '' },
}, { _id: false });

const PaymentAttemptSchema = new mongoose.Schema({
  provider: { type: String, default: '' },
  method: { type: String, default: '' },
  reference: { type: String, default: '' },
  status: { type: String, default: '' },
  amount: { type: Number, default: 0 },
  currency: { type: String, default: 'NGN' },
  channel: { type: String, default: '' },
  gatewayResponse: { type: String, default: '' },
  paidAt: { type: Date },
  raw: { type: mongoose.Schema.Types.Mixed },
}, { _id: false, timestamps: true });

const AuditSchema = new mongoose.Schema({
  action: { type: String, required: true },
  actor: { type: String, default: 'system' },
  actorId: { type: String, default: '' },
  note: { type: String, default: '' },
  meta: { type: mongoose.Schema.Types.Mixed },
  at: { type: Date, default: Date.now },
}, { _id: false });

const OrderSchema = new mongoose.Schema({
  orderReference: { type: String, required: true, unique: true, index: true },
  clientReference: { type: String, default: '', index: true },
  customerName: { type: String, required: true, trim: true },
  customerEmail: { type: String, default: '', trim: true, lowercase: true },
  customerPhone: { type: String, required: true, trim: true },
  deliveryState: { type: String, default: '', trim: true },
  deliveryCity: { type: String, default: '', trim: true },
  deliveryAddress: { type: String, default: '', trim: true },
  landmark: { type: String, default: '', trim: true },
  deliveryInstructions: { type: String, default: '', trim: true },
  items: { type: [OrderItemSchema], required: true },
  subtotal: { type: Number, required: true },
  deliveryFee: { type: Number, required: true, default: 0 },
  discount: { type: Number, required: true, default: 0 },
  total: { type: Number, required: true },
  currency: { type: String, default: 'NGN' },
  paymentMethod: { type: String, default: 'BANK_TRANSFER' }, // PAYSTACK_TRANSFER | PAYSTACK_ONLINE | MANUAL_BANK_TRANSFER
  paymentProvider: { type: String, default: '' }, // PAYSTACK | MANUAL
  paymentReference: { type: String, default: '', index: true },
  paystackAccessCode: { type: String, default: '' },
  paystackAuthorizationUrl: { type: String, default: '' },
  transferAccount: {
    bankName: { type: String, default: '' },
    accountName: { type: String, default: '' },
    accountNumber: { type: String, default: '' },
    expiresAt: { type: Date },
  },
  paymentStatus: { type: String, enum: ['PENDING', 'PROCESSING', 'PAID', 'FAILED', 'EXPIRED', 'REJECTED', 'REFUNDED', 'AWAITING_MANUAL_VERIFICATION'], default: 'PENDING' },
  orderStatus: { type: String, enum: ['AWAITING_PAYMENT', 'AWAITING_MANUAL_VERIFICATION', 'PROCESSING', 'SHIPPED', 'DELIVERED', 'CANCELLED'], default: 'AWAITING_PAYMENT' },
  paidAt: { type: Date },
  paymentConfirmedAt: { type: Date },
  paymentChannel: { type: String, default: '' },
  gatewayResponse: { type: String, default: '' },
  paymentAttempts: { type: [PaymentAttemptSchema], default: [] },
  receiptUrl: { type: String, default: '' },
  receiptUploadedAt: { type: Date },
  receiptNote: { type: String, default: '' },
  notes: { type: String, default: '' },
  receiptSentViaWhatsApp: { type: Boolean, default: false },
  audit: { type: [AuditSchema], default: [] },
}, { timestamps: true });

OrderSchema.index({ createdAt: -1 });
OrderSchema.index({ paymentStatus: 1, createdAt: -1 });
OrderSchema.index({ orderStatus: 1, createdAt: -1 });

module.exports = mongoose.model('Order', OrderSchema);
