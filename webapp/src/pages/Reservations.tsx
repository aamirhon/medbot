import { useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { useTelegramBackButton } from '../hooks/useTelegramBackButton';
import { useReservations } from '../hooks/useReservations';
import type { CartItem, Reservation } from '../types';

interface Props {
  addItem: (product: CartItem['product'], qty: number, packSize?: '50T' | '100T' | null) => void;
}

function fmt(n: number) {
  if (!Number.isFinite(n)) return '—';
  return n.toLocaleString('ru-RU');
}

function wordForm(n: number, one: string, few: string, many: string) {
  const mod10 = n % 10;
  const mod100 = n % 100;
  if (mod100 >= 11 && mod100 <= 19) return `${n} ${many}`;
  if (mod10 === 1) return `${n} ${one}`;
  if (mod10 >= 2 && mod10 <= 4) return `${n} ${few}`;
  return `${n} ${many}`;
}

function daysLeft(expiresAt: string): number {
  return Math.ceil((new Date(expiresAt).getTime() - Date.now()) / 86_400_000);
}

function fmtDate(iso: string): string {
  return new Date(iso).toLocaleDateString('ru-RU', { day: 'numeric', month: 'long' });
}

function itemTotal(item: CartItem): number {
  return item.product.price ?? 0;
}

export function Reservations({ addItem }: Props) {
  useTelegramBackButton();
  const navigate = useNavigate();
  const { reservations, deleteReservation, refresh } = useReservations();

  // Re-read localStorage when page becomes visible
  useEffect(() => { refresh(); }, []);

  const sorted = [...reservations].sort(
    (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
  );

  function convertToOrder(res: Reservation) {
    for (const item of res.items) {
      addItem(item.product, item.quantity, item.selectedPackSize);
    }
    deleteReservation(res.id);
    navigate('/cart');
  }

  if (sorted.length === 0) {
    return (
      <div className="page empty-state" style={{ paddingTop: '30%' }}>
        <div className="empty-state__icon">📋</div>
        <div className="empty-state__title">Нет активных резерваций</div>
        <p>Добавьте товары из каталога и нажмите&nbsp;«Забронировать»</p>
        <button className="btn-primary" style={{ marginTop: 24 }} onClick={() => navigate('/')}>
          Перейти в каталог
        </button>
      </div>
    );
  }

  return (
    <div className="page" style={{ paddingBottom: 'calc(80px + env(safe-area-inset-bottom))' }}>
      {sorted.map(res => {
        const days = daysLeft(res.expiresAt);
        const expired = days <= 0;

        // Group by category
        const groups: Record<string, CartItem[]> = {};
        for (const item of res.items) {
          (groups[item.product.category] ??= []).push(item);
        }

        const total = res.items.reduce((s, i) => s + itemTotal(i) * i.quantity, 0);

        return (
          <div key={res.id} className="res-card">
            <div className="res-card__header">
              <span className="res-card__id">{res.id}</span>
              <span className={`res-card__status ${expired ? 'res-card__status--expired' : ''}`}>
                {expired
                  ? 'Срок резервации истёк'
                  : `Активна ещё ${wordForm(days, 'день', 'дня', 'дней')} — до ${fmtDate(res.expiresAt)}`}
              </span>
            </div>

            {Object.entries(groups).map(([cat, groupItems]) => (
              <div key={cat} className="res-card__group">
                <div className="res-card__group-name">{cat}</div>
                {groupItems.map(item => (
                  <div key={item.product.id} className="res-card__item">
                    <span className="res-card__item-name">{item.product.name}</span>
                    <span className="res-card__item-qty">
                      {item.selectedPackSize && (
                        <span className="cart-pack-badge" style={{ marginRight: 4 }}>
                          {item.selectedPackSize}
                        </span>
                      )}
                      × {item.quantity} — {fmt(itemTotal(item) * item.quantity)} сум
                    </span>
                  </div>
                ))}
              </div>
            ))}

            <div className="res-card__total-row">
              Итого: <strong>{fmt(total)} сум</strong>
            </div>

            <div className="res-card__actions">
              <button
                className="btn-outline"
                onClick={() => {
                  if (confirm('Удалить резервацию?')) deleteReservation(res.id);
                }}
              >
                Удалить
              </button>
              {!expired && (
                <button className="btn-primary" style={{ flex: 1 }} onClick={() => convertToOrder(res)}>
                  Оформить заказ
                </button>
              )}
            </div>
          </div>
        );
      })}
    </div>
  );
}
