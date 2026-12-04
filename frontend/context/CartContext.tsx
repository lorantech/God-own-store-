'use client';

import React, { createContext, useContext, useEffect, useMemo, useState } from 'react';
import { CartItem, Product } from '@/types';

export interface AddToCartOptions {
  quantity?: number;
  selectedColor?: string;
  selectedSize?: string;
  variantId?: string;
  openDrawer?: boolean;
}

interface CartContextType {
  items: CartItem[];
  addToCart: (product: Product, quantityOrOptions?: number | AddToCartOptions) => void;
  removeFromCart: (key: string) => void;
  updateQuantity: (key: string, quantity: number) => void;
  clearCart: () => void;
  isOpen: boolean;
  setIsOpen: (open: boolean) => void;
  subtotal: number;
  total: number;
  itemCount: number;
}

const CartContext = createContext<CartContextType | undefined>(undefined);
const STORAGE_KEY = 'cart';

function normalizeOptions(quantityOrOptions?: number | AddToCartOptions): Required<Pick<AddToCartOptions, 'quantity' | 'openDrawer'>> & AddToCartOptions {
  if (typeof quantityOrOptions === 'number') return { quantity: quantityOrOptions, openDrawer: true };
  return { quantity: 1, openDrawer: true, ...(quantityOrOptions || {}) };
}

export function makeCartKey(product: Product, opts: AddToCartOptions) {
  const variantId = opts.variantId || product._id;
  const color = (opts.selectedColor || product.color || '').trim().toLowerCase();
  const size = (opts.selectedSize || '').trim().toLowerCase();
  return [product._id, variantId, color, size].join('::');
}

function normalizeStoredItem(raw: any): CartItem | null {
  if (!raw || !raw.product || !raw.product._id) return null;
  const quantity = Number(raw.quantity);
  if (!Number.isFinite(quantity) || quantity < 1) return null;
  const selectedColor = typeof raw.selectedColor === 'string' ? raw.selectedColor : raw.product.color || '';
  const selectedSize = typeof raw.selectedSize === 'string' ? raw.selectedSize : '';
  const variantId = typeof raw.variantId === 'string' ? raw.variantId : raw.product._id;
  const key = typeof raw.key === 'string' && raw.key ? raw.key : makeCartKey(raw.product, { variantId, selectedColor, selectedSize });
  return {
    key,
    product: raw.product,
    quantity: Math.min(99, Math.floor(quantity)),
    selectedColor,
    selectedSize,
    variantId,
  };
}

export const CartProvider = ({ children }: { children: React.ReactNode }) => {
  const [items, setItems] = useState<CartItem[]>([]);
  const [isOpen, setIsOpen] = useState(false);
  const [hydrated, setHydrated] = useState(false);

  useEffect(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEY);
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed)) {
          setItems(parsed.map(normalizeStoredItem).filter(Boolean) as CartItem[]);
        }
      }
    } catch {}
    setHydrated(true);
  }, []);

  useEffect(() => {
    if (!hydrated) return;
    localStorage.setItem(STORAGE_KEY, JSON.stringify(items));
  }, [items, hydrated]);

  const addToCart = (product: Product, quantityOrOptions?: number | AddToCartOptions) => {
    const opts = normalizeOptions(quantityOrOptions);
    const quantity = Math.max(1, Math.min(99, Math.floor(opts.quantity || 1)));
    const key = makeCartKey(product, opts);
    const selectedColor = opts.selectedColor || product.color || '';
    const selectedSize = opts.selectedSize || '';
    const variantId = opts.variantId || product._id;
    setItems((prev) => {
      const existing = prev.find((item) => item.key === key);
      if (existing) {
        return prev.map((item) => item.key === key ? { ...item, quantity: Math.min(99, item.quantity + quantity) } : item);
      }
      return [...prev, { key, product, quantity, selectedColor, selectedSize, variantId }];
    });
    if (opts.openDrawer) setIsOpen(true);
  };

  const removeFromCart = (key: string) => {
    setItems((prev) => prev.filter((item) => item.key !== key));
  };

  const updateQuantity = (key: string, quantity: number) => {
    if (quantity <= 0) {
      removeFromCart(key);
      return;
    }
    setItems((prev) => prev.map((item) => item.key === key ? { ...item, quantity: Math.min(99, Math.floor(quantity)) } : item));
  };

  const clearCart = () => setItems([]);

  const subtotal = useMemo(() => items.reduce((sum, item) => sum + (item.product.discountPrice ?? item.product.price) * item.quantity, 0), [items]);
  const total = subtotal;
  const itemCount = useMemo(() => items.reduce((sum, item) => sum + item.quantity, 0), [items]);

  return (
    <CartContext.Provider value={{ items, addToCart, removeFromCart, updateQuantity, clearCart, isOpen, setIsOpen, subtotal, total, itemCount }}>
      {children}
    </CartContext.Provider>
  );
};

export const useCart = () => {
  const context = useContext(CartContext);
  if (!context) throw new Error('useCart must be used within CartProvider');
  return context;
};
