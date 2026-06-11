import { useState, useCallback } from 'react';
import type { OrderCreate, OrderHistoryItem } from '../types';
import { apiFetch } from '../api';

function _ruError(e: unknown): string {
  const msg = e instanceof Error ? e.message : String(e);
  if (msg.includes('Failed to fetch') || msg.includes('NetworkError') || msg.includes('Network request failed')) {
    return 'cold_start';
  }
  if (msg.includes('401') || msg.includes('Unauthorized')) return 'Доступ запрещён. Откройте приложение через Telegram.';
  if (msg.includes('403')) return 'Доступ запрещён.';
  if (msg.includes('404')) return 'Не найдено.';
  if (msg.includes('422')) return 'Ошибка данных заказа. Попробуйте снова или очистите корзину.';
  if (msg.includes('423')) return 'Заказ уже принят складом и не может быть изменён.';
  if (msg.includes('500') || msg.includes('Internal Server Error')) return 'Ошибка сервера. Попробуйте позже.';
  // Avoid showing raw JSON or long stack traces to the user
  if (msg.startsWith('{') || msg.startsWith('[') || msg.length > 200) {
    return 'Произошла ошибка, попробуйте снова.';
  }
  return msg || 'Произошла ошибка, попробуйте снова.';
}

async function _checkBackendAlive(): Promise<boolean> {
  try {
    const r = await apiFetch('/health', { method: 'GET' });
    return r.ok;
  } catch {
    return false;
  }
}

// Авторизация: заголовки X-Telegram-Init-Data / X-Dev-Telegram-Id
// проставляет apiFetch (см. src/api.ts); initData оставлен в сигнатуре
// для совместимости вызовов.
export function useOrders(initData: string) {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const headers = {
    'Content-Type': 'application/json',
  };

  const createOrder = useCallback(
    async (order: OrderCreate): Promise<string | null> => {
      setLoading(true);
      setError(null);
      console.log('[useOrders] Submitting to: /orders');
      try {
        const res = await apiFetch(`/orders`, {
          method: 'POST',
          headers,
          body: JSON.stringify(order),
        });
        if (!res.ok) throw new Error(await res.text());
        const data = await res.json();
        return data.order_id;
      } catch (e: unknown) {
        const translated = _ruError(e);
        if (translated === 'cold_start') {
          // Backend is sleeping — check if it's actually reachable
          const alive = await _checkBackendAlive();
          if (!alive) {
            setError('Сервер просыпается, подождите 10–15 секунд и попробуйте снова.');
          } else {
            setError('Ошибка соединения с сервером. Попробуйте снова.');
          }
        } else {
          setError(translated);
        }
        return null;
      } finally {
        setLoading(false);
      }
    },
    [initData]
  );

  const fetchHistory = useCallback(async (): Promise<OrderHistoryItem[]> => {
    setLoading(true);
    setError(null);
    try {
      const res = await apiFetch(`/orders/history`, { headers });
      if (!res.ok) throw new Error(await res.text());
      return res.json();
    } catch (e: unknown) {
      const translated = _ruError(e);
      setError(translated === 'cold_start' ? 'Нет соединения с сервером.' : translated);
      return [];
    } finally {
      setLoading(false);
    }
  }, [initData]);

  const fetchOrder = useCallback(
    async (orderId: string): Promise<any | null> => {
      setLoading(true);
      setError(null);
      try {
        const res = await apiFetch(`/orders/${orderId}`, { headers });
        if (!res.ok) throw new Error(await res.text());
        return res.json();
      } catch (e: unknown) {
        const translated = _ruError(e);
        setError(translated === 'cold_start' ? 'Нет соединения с сервером.' : translated);
        return null;
      } finally {
        setLoading(false);
      }
    },
    [initData]
  );

  const cancelOrder = useCallback(
    async (orderId: string): Promise<boolean> => {
      setLoading(true);
      setError(null);
      try {
        const res = await apiFetch(`/orders/${orderId}`, {
          method: 'DELETE',
          headers,
        });
        return res.ok;
      } catch (e: unknown) {
        const translated = _ruError(e);
        setError(translated === 'cold_start' ? 'Нет соединения с сервером.' : translated);
        return false;
      } finally {
        setLoading(false);
      }
    },
    [initData]
  );

  const updateOrder = useCallback(
    async (orderId: string, payload: { items: any[]; note?: string }): Promise<boolean> => {
      setLoading(true);
      setError(null);
      try {
        const res = await apiFetch(`/orders/${orderId}`, {
          method: 'PATCH',
          headers,
          body: JSON.stringify(payload),
        });
        if (res.status === 423) {
          setError('Заказ уже принят складом и не может быть изменён.');
          return false;
        }
        return res.ok;
      } catch (e: unknown) {
        const translated = _ruError(e);
        setError(translated === 'cold_start' ? 'Нет соединения с сервером.' : translated);
        return false;
      } finally {
        setLoading(false);
      }
    },
    [initData]
  );

  return { createOrder, fetchHistory, fetchOrder, cancelOrder, updateOrder, loading, error };
}
