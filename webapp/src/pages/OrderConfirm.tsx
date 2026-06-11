import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import type { CartItem, TelegramUser } from '../types';
import { useOrders } from '../hooks/useOrders';
import { loadProfile } from './Profile';

interface Props {
  items: CartItem[];
  note: string;
  user: TelegramUser | null;
  initData: string;
  getItemPrice: (item: CartItem) => number;
  totalPrice: number;
  clearCart: () => void;
}

function fmt(n: number) {
  if (!Number.isFinite(n)) return '—';
  return n.toLocaleString('ru-RU');
}

export function OrderConfirm({ items, note, user, initData, getItemPrice, totalPrice, clearCart }: Props) {
  const navigate = useNavigate();
  const { createOrder, loading, error } = useOrders(initData);
  const profile = loadProfile();
  const [clientName, setClientName] = useState(
    profile?.organization || profile?.fullName
    || (user ? `${user.first_name}${user.last_name ? ' ' + user.last_name : ''}` : '')
  );
  const [successOrderId, setSuccessOrderId] = useState<string | null>(null);

  const hasOnRequest = items.some(i => !i.product.in_stock);

  const handleConfirm = async () => {
    if (!clientName.trim()) return;

    // Cast to any to safely read both new (name/brand) and old (name_ru/producer) formats
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const orderItems = items.map(item => {
      const p = item.product as any;
      return {
        product_id: p.id ?? '',
        name_en:    p.name    ?? p.name_ru   ?? '',
        name_ru:    p.name_ru ?? p.name      ?? '',
        category:   p.category  ?? '',
        subcategory: p.subcategory ?? '',
        producer:   p.brand    ?? p.producer ?? '',
        quantity:   item.quantity,
        unit:       p.unit ?? '',
        pack_size:  p.pack_size ? String(p.pack_size) : (item.selectedPackSize ?? null),
        price:      getItemPrice(item),
      };
    });

    const orderId = await createOrder({
      client_name: clientName,
      telegram_username: user?.username ?? '',
      telegram_id: user?.id ?? 0,
      items: orderItems,
      note: note || undefined,
    });

    if (orderId) {
      clearCart();
      setSuccessOrderId(orderId);
    }
  };

  if (successOrderId) {
    return (
      <div className="page success-screen">
        <div className="success-icon">✓</div>
        <div>
          <p style={{ color: 'var(--text-muted)', fontSize: 14 }}>Заказ успешно оформлен</p>
          <div className="success-order-id">{successOrderId}</div>
        </div>
        <p style={{ fontSize: 14, color: 'var(--text-muted)' }}>
          Наш менеджер свяжется с вами в ближайшее время.
        </p>
        <button
          className="btn-primary"
          style={{ marginTop: 8 }}
          onClick={() => navigate(`/order/${successOrderId}`, { replace: true })}
        >
          Перейти к заказу
        </button>
        <button
          className="btn-secondary"
          onClick={() => navigate('/', { replace: true })}
        >
          На главную
        </button>
      </div>
    );
  }

  return (
    <div style={{ height: '100vh', display: 'flex', flexDirection: 'column', overflow: 'hidden' }}>
      {/* Scrollable content */}
      <div className="page" style={{ flex: 1, overflowY: 'auto', paddingBottom: '160px' }}>
        <label className="input-label">Имя / Название организации</label>
        <input
          className="input"
          value={clientName}
          onChange={e => setClientName(e.target.value)}
          placeholder="Введите ваше имя или название лаборатории"
        />

        <div className="section-heading" style={{ marginTop: 20 }}>Состав заказа</div>
        <div className="confirm-summary">
          {items.map(item => (
            <div key={item.product.id} className="confirm-row">
              <span className="confirm-row__label">
                {item.product.name}
                {item.product.pack_size ? ` (${item.product.pack_size} ${item.product.unit})` : ''}
                {' '}× {item.quantity}
              </span>
              <span className="confirm-row__value">
                {fmt(getItemPrice(item) * item.quantity)} сум
              </span>
            </div>
          ))}
          <div className="divider" />
          <div className="confirm-row">
            <span className="confirm-row__label" style={{ fontWeight: 700 }}>Итого</span>
            <span className="confirm-row__value" style={{ color: 'var(--navy)' }}>
              {fmt(totalPrice)} сум
            </span>
          </div>
        </div>

        {note && (
          <div style={{
            margin: '16px 0 8px',
            padding: '12px 14px',
            backgroundColor: '#F7F9FC',
            borderRadius: '10px',
            border: '1px solid #E8ECF4',
          }}>
            <p style={{ fontSize: 11, fontWeight: 700, color: '#8A96A3', letterSpacing: '0.8px', textTransform: 'uppercase', marginBottom: 8 }}>
              Примечание
            </p>
            <div style={{ fontSize: 14, color: '#2C3E6B', lineHeight: 1.5, wordBreak: 'break-word', whiteSpace: 'pre-wrap', overflowWrap: 'anywhere', minHeight: 20 }}>
              {note}
            </div>
          </div>
        )}

        {hasOnRequest && (
          <div className="warning-banner">
            ⚠️ Позиции «По предзаказу» будут поставлены в течение 20 рабочих дней.
          </div>
        )}

        {error && (
          <div style={{
            color: '#d32f2f', background: '#ffebee',
            padding: '12px', borderRadius: '8px', marginTop: 8,
          }}>
            {typeof error === 'string' && !error.includes('Failed to fetch') && !error.includes('NetworkError')
              ? error
              : 'Ошибка соединения с сервером. Попробуйте снова.'}
          </div>
        )}
      </div>

      {/* Fixed button bar — sits above bottom nav */}
      <div style={{
        position: 'fixed',
        bottom: '65px',
        left: 0,
        right: 0,
        maxWidth: 'var(--container-max, 480px)',
        margin: '0 auto',
        backgroundColor: 'var(--bg, #fff)',
        padding: '12px 16px',
        borderTop: '1px solid var(--border, #eee)',
        zIndex: 100,
      }}>
        <button
          className="btn-primary"
          style={{ width: '100%' }}
          onClick={handleConfirm}
          disabled={loading || !clientName.trim()}
        >
          {loading ? 'Отправка…' : 'Подтвердить заказ'}
        </button>
      </div>
    </div>
  );
}
