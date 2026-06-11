import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import type { OrderHistoryItem } from '../types';
import { useOrders } from '../hooks/useOrders';
import { useTelegramBackButton } from '../hooks/useTelegramBackButton';

interface Props {
  initData: string;
}

const STATUS_MAP: Record<string, { label: string; color: string }> = {
  new:        { label: 'Новый',      color: '#2B55C5' },
  sent:       { label: 'Новый',      color: '#2B55C5' },
  paid:       { label: 'Оплачен',    color: '#1976D2' },
  warehouse:  { label: 'На складе',  color: '#F57C00' },
  in_transit: { label: 'В пути',     color: '#7B1FA2' },
  delivered:  { label: 'Доставлен',  color: '#388E3C' },
  accepted:   { label: 'Принят',     color: '#F57C00' },
  cancelled:  { label: 'Отменён',    color: '#D32F2F' },
  expired:    { label: 'Просрочен',  color: '#9E9E9E' },
};

function resolveDisplayStatus(order: OrderHistoryItem): string {
  if (order.status === 'cancelled') return 'cancelled';
  if (order.status === 'expired') return 'expired';
  const ageMs = Date.now() - new Date(order.created_at ?? order.datetime).getTime();
  if ((order.status === 'new' || order.status === 'sent') && ageMs > 3 * 24 * 60 * 60 * 1000) {
    return 'expired';
  }
  return order.status;
}

function fmt(n: number) {
  return n.toLocaleString('ru-RU');
}

function orderTotal(order: OrderHistoryItem): number {
  return order.items.reduce((sum, item) => {
    const price = parseFloat(item.price) || 0;
    const qty   = parseInt(item.quantity) || 0;
    return sum + price * qty;
  }, 0);
}

export function OrderHistory({ initData }: Props) {
  useTelegramBackButton();
  const navigate = useNavigate();
  const { fetchHistory, loading, error } = useOrders(initData);
  const [orders, setOrders] = useState<OrderHistoryItem[]>([]);

  useEffect(() => {
    fetchHistory().then(data => {
      if (data) setOrders(data);
    });
  }, []);

  if (loading) {
    return (
      <div className="page" style={{ display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
        <div className="spinner" />
      </div>
    );
  }

  if (error) {
    return (
      <div className="page">
        <div className="error-msg">{error}</div>
      </div>
    );
  }

  if (orders.length === 0) {
    return (
      <div className="page" style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 12, paddingTop: 60 }}>
        <div style={{ fontSize: 48 }}>📋</div>
        <p style={{ color: 'var(--text-muted)', fontSize: 15 }}>История заказов пуста</p>
        <button className="btn-secondary" onClick={() => navigate('/')}>На главную</button>
      </div>
    );
  }

  return (
    <div className="page">
      <div className="section-heading" style={{ marginBottom: 12 }}>История заказов</div>
      <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
        {orders.map(order => {
          const displayStatus = resolveDisplayStatus(order);
          const statusInfo = STATUS_MAP[displayStatus] ?? { label: displayStatus, color: '#9E9E9E' };
          const total = orderTotal(order);
          return (
            <div
              key={order.order_id}
              className="history-card"
              onClick={() => navigate(`/order/${order.order_id}`)}
            >
              <div className="history-card__header">
                <span className="history-card__id">{order.order_id}</span>
                <span
                  className="status-badge"
                  style={{ color: statusInfo.color, borderColor: statusInfo.color }}
                >
                  {statusInfo.label}
                </span>
              </div>
              <div className="history-card__meta">
                <span>{order.datetime.slice(0, 10)}</span>
                <span>{order.items.length} поз.</span>
                {total > 0 && <span>{fmt(total)} сум</span>}
              </div>
              <div className="history-card__preview">
                {order.items.slice(0, 2).map((item, i) => (
                  <span key={i} className="history-card__item-name">
                    {item.name}
                    {i < Math.min(order.items.length, 2) - 1 ? ', ' : ''}
                  </span>
                ))}
                {order.items.length > 2 && (
                  <span style={{ color: 'var(--text-muted)' }}> +{order.items.length - 2}</span>
                )}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
