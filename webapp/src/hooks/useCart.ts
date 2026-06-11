import { useState, useCallback, useEffect } from 'react';
import type { CartItem, Product } from '../types';

const CART_KEY = 'alba_cart_items';

function _load(): CartItem[] {
  try {
    // Migrate old key if present
    const legacy = localStorage.getItem('alba_cart');
    if (legacy && !localStorage.getItem(CART_KEY)) {
      localStorage.setItem(CART_KEY, legacy);
      localStorage.removeItem('alba_cart');
    }
    const raw = localStorage.getItem(CART_KEY);
    const result = raw ? (JSON.parse(raw) as CartItem[]) : [];
    console.log('[useCart] init from localStorage:', result.length, 'items');
    return result;
  } catch (e) {
    console.warn('[useCart] failed to load from localStorage:', e);
    return [];
  }
}

function _save(items: CartItem[]): void {
  try {
    localStorage.setItem(CART_KEY, JSON.stringify(items));
  } catch { /* quota exceeded — ignore */ }
}

export function useCart() {
  const [items, setItems] = useState<CartItem[]>(_load);

  // Persist on every change
  useEffect(() => {
    _save(items);
  }, [items]);

  const addItem = useCallback((product: Product, quantity = 1, packSize?: '50T' | '100T' | null) => {
    setItems(prev => {
      const existing = prev.find(i => i.product.id === product.id);
      if (existing) {
        return prev.map(i =>
          i.product.id === product.id
            ? {
                ...i,
                quantity: i.quantity + quantity,
                ...(packSize !== undefined && { selectedPackSize: packSize }),
              }
            : i
        );
      }
      return [...prev, { product, quantity, selectedPackSize: packSize ?? null }];
    });
  }, []);

  const removeItem = useCallback((productId: string) => {
    setItems(prev => prev.filter(i => i.product.id !== productId));
  }, []);

  const updateQuantity = useCallback((productId: string, quantity: number) => {
    if (quantity <= 0) {
      setItems(prev => prev.filter(i => i.product.id !== productId));
    } else {
      setItems(prev =>
        prev.map(i =>
          i.product.id === productId ? { ...i, quantity } : i
        )
      );
    }
  }, []);

  const setPackSize = useCallback((productId: string, packSize: '50T' | '100T') => {
    setItems(prev =>
      prev.map(i =>
        i.product.id === productId ? { ...i, selectedPackSize: packSize } : i
      )
    );
  }, []);

  const clearCart = useCallback(() => {
    setItems([]);
    try { localStorage.removeItem(CART_KEY); } catch { /* ignore */ }
  }, []);

  const loadFromParsed = useCallback(
    (parsed: { product_id: string | null; quantity: number; pack_size?: string }[], catalog: Product[]) => {
      const byId = Object.fromEntries(catalog.map(p => [p.id, p]));
      const newItems: CartItem[] = [];
      for (const p of parsed) {
        if (!p.product_id) continue;
        const prod = byId[p.product_id];
        if (!prod) continue;
        newItems.push({
          product: prod,
          quantity: p.quantity,
          selectedPackSize: (p.pack_size as '50T' | '100T') ?? null,
        });
      }
      setItems(newItems);
    },
    []
  );

  const totalCount = items.reduce((s, i) => s + i.quantity, 0);

  const getItemPrice = (item: CartItem): number => item.product.price;

  const totalPrice = items.reduce((s, i) => s + getItemPrice(i) * i.quantity, 0);

  return {
    items,
    addItem,
    removeItem,
    updateQuantity,
    setPackSize,
    clearCart,
    loadFromParsed,
    totalCount,
    totalPrice,
    getItemPrice,
    hasItem: (id: string) => items.some(i => i.product.id === id),
    getQuantity: (id: string) => items.find(i => i.product.id === id)?.quantity ?? 0,
  };
}
