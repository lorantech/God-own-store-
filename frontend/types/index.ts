export interface Product {
  _id: string;
  name: string;
  description: string;
  price: number;
  discountPrice?: number;
  category: string;
  images: string[];
  color?: string;
  variantGroup?: string;
  isPrimary?: boolean;
  variantOrder?: number;
  sizes?: string;
  featured: boolean;
  inStock: boolean;
  published?: boolean;
  createdAt: string;
}

export interface Category {
  _id: string;
  name: string;
  description?: string;
  image?: string;
  createdAt: string;
}

export interface Review {
  _id: string;
  name: string;
  handle?: string;
  rating: number;
  title?: string;
  comment?: string;
  type: 'text' | 'video';
  image?: string;
  mediaUrl?: string;
  product?: string;
  approved: boolean;
  createdAt: string;
}

export interface CEOCorner {
  _id: string;
  title: string;
  content: string;
  image?: string;
  quote?: string;
  fullName?: string;
  position?: string;
  welcomeMessage?: string;
  introduction?: string;
  story?: string;
  vision?: string;
  mission?: string;
  personalMessage?: string;
  published?: boolean;
  createdAt: string;
}

export interface Settings {
  logo?: string;
  storeName: string;
  tagline: string;
  whatsapp: string;
  bankName?: string;
  accountName?: string;
  accountNumber?: string;
  deliveryFee?: number;
}

export interface CartItem {
  key: string;
  product: Product;
  quantity: number;
  selectedColor?: string;
  selectedSize?: string;
  variantId?: string;
}

export interface OrderItemPayload {
  productId: string;
  name: string;
  image?: string;
  category?: string;
  variantId?: string;
  variantLabel?: string;
  color?: string;
  size?: string;
  unitPrice: number;
  quantity: number;
  lineTotal: number;
  productUrl?: string;
}

export interface OrderAudit {
  action: string;
  actor?: string;
  actorId?: string;
  note?: string;
  at?: string;
  meta?: any;
}

export interface Order {
  _id: string;
  orderReference: string;
  clientReference?: string;
  customerName: string;
  customerEmail?: string;
  customerPhone: string;
  deliveryState?: string;
  deliveryCity?: string;
  deliveryAddress?: string;
  landmark?: string;
  deliveryInstructions?: string;
  items: OrderItemPayload[];
  subtotal: number;
  discount?: number;
  deliveryFee: number;
  total: number;
  currency?: string;
  paymentMethod: string;
  paymentProvider?: string;
  paymentReference?: string;
  paystackAccessCode?: string;
  paystackAuthorizationUrl?: string;
  transferAccount?: { bankName?: string; accountName?: string; accountNumber?: string; expiresAt?: string };
  paymentStatus: 'PENDING' | 'PROCESSING' | 'PAID' | 'FAILED' | 'EXPIRED' | 'REJECTED' | 'REFUNDED' | 'AWAITING_MANUAL_VERIFICATION';
  orderStatus: 'AWAITING_PAYMENT' | 'AWAITING_MANUAL_VERIFICATION' | 'PROCESSING' | 'SHIPPED' | 'DELIVERED' | 'CANCELLED';
  paidAt?: string;
  paymentConfirmedAt?: string;
  paymentChannel?: string;
  gatewayResponse?: string;
  receiptUrl?: string;
  receiptUploadedAt?: string;
  receiptNote?: string;
  notes?: string;
  receiptSentViaWhatsApp?: boolean;
  audit?: OrderAudit[];
  createdAt: string;
  updatedAt?: string;
}
