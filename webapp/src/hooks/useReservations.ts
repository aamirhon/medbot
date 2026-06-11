import { useState, useCallback } from 'react';
import type { CartItem, Reservation } from '../types';
import { apiFetch } from '../api';

const KEY = 'alba_reservations';
const COUNTER_KEY = 'alba_res_counter';

interface _Counter {
  date: string;
  letter: string;
  number: number;
}

function _nextLetter(current: string): string {
  const chars = current.split('');
  let i = chars.length - 1;
  while (i >= 0) {
    if (chars[i] < 'Z') {
      chars[i] = String.fromCharCode(chars[i].charCodeAt(0) + 1);
      return chars.join('');
    }
    chars[i] = 'A';
    i--;
  }
  return 'A' + chars.join('');
}

function _nextResId(): string {
  const now = new Date();
  const dd   = String(now.getDate()).padStart(2, '0');
  const mm   = String(now.getMonth() + 1).padStart(2, '0');
  const yyyy = String(now.getFullYear());
  const today = `${dd}${mm}${yyyy}`;

  let counter: _Counter;
  try {
    counter = JSON.parse(localStorage.getItem(COUNTER_KEY) ?? 'null') ?? { date: '', letter: 'AA', number: 0 };
  } catch {
    counter = { date: '', letter: 'AA', number: 0 };
  }

  if (counter.date !== today) {
    counter = { date: today, letter: 'AA', number: 1 };
  } else if (counter.number >= 999) {
    counter = { date: today, letter: _nextLetter(counter.letter), number: 1 };
  } else {
    counter = { ...counter, number: counter.number + 1 };
  }

  localStorage.setItem(COUNTER_KEY, JSON.stringify(counter));
  return `${today}-BR-${counter.letter}-${String(counter.number).padStart(3, '0')}`;
}

function load(): Reservation[] {
  try {
    return JSON.parse(localStorage.getItem(KEY) ?? '[]');
  } catch {
    return [];
  }
}

function persist(list: Reservation[]) {
  localStorage.setItem(KEY, JSON.stringify(list));
}

function _getItemPrice(item: CartItem): number {
  return item.product.price ?? 0;
}

function _postToSheets(
  reservation: Reservation,
  telegramId: number,
  username: string,
  clientName: string,
): void {
  const body = {
    res_id: reservation.id,
    created_at: reservation.createdAt,
    expires_at: reservation.expiresAt,
    telegram_id: telegramId,
    username,
    client_name: clientName,
    note: reservation.note,
    items: reservation.items.map(i => ({
      product_id: i.product.id,
      name: i.product.name,
      brand: i.product.brand,
      category: i.product.category,
      quantity: i.quantity,
      unit: i.product.unit,
      pack_size: i.selectedPackSize ?? i.product.pack_size ?? null,
      price: _getItemPrice(i),
    })),
  };
  apiFetch('/reservations', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  }).catch(() => {});
}

export function useReservations() {
  const [reservations, setReservations] = useState<Reservation[]>(load);

  const createReservation = useCallback(
    (items: CartItem[], note: string, telegramId?: number, username?: string, clientName?: string): string => {
      const now = new Date();
      const expires = new Date(now.getTime() + 3 * 24 * 60 * 60 * 1000);
      const id = _nextResId();

      const reservation: Reservation = {
        id,
        items: items.map(i => ({ ...i })),
        createdAt: now.toISOString(),
        expiresAt: expires.toISOString(),
        note,
      };

      const existing = load();
      const updated = [...existing, reservation];
      persist(updated);
      setReservations(updated);

      if (telegramId) {
        _postToSheets(reservation, telegramId, username ?? '', clientName ?? '');
      }

      return id;
    },
    []
  );

  const deleteReservation = useCallback((id: string) => {
    const updated = load().filter(r => r.id !== id);
    persist(updated);
    setReservations(updated);
  }, []);

  const refresh = useCallback(() => {
    setReservations(load());
  }, []);

  return { reservations, createReservation, deleteReservation, refresh };
}
