import { useEffect, useState } from 'react';
import { StaffBottomNav } from '../StaffPanel';
import { apiFetch } from '../../api';

interface StaffOrdersProps {
  telegramId: number;
}

interface Order {
  id: string;
  datetime: string;
  client_tg_id: string;
  client_username: string;
  client_name: string;
  items: string;
  note: string;
  total: string;
  status: string;
  updated_at: string;
}

const STATUS_COLORS: Record<string, string> = {
  'Новый':           '#6B7A99',
  'Не оплачено':     '#D97706',
  'Принят складом':  '#2B55C5',
  'В пути':          '#3E9BAA',
  'Доставлен':       '#1E8A5E',
  'Отменён':         '#D42B2B',
};

export function StaffOrders({ telegramId }: StaffOrdersProps) {
  const [orders, setOrders] = useState<Order[] | null>(null);
  const [filter, setFilter] = useState<string>('all');

  useEffect(() => {
    apiFetch('/staff/orders')
      .then(r => r.json())
      .catch(() => [])
      .then(setOrders);
  }, [telegramId]);

  const statuses = ['all', 'Новый', 'Не оплачено', 'Принят складом', 'В пути', 'Доставлен'];

  const filtered = orders
    ? (filter === 'all' ? orders : orders.filter(o => o.status === filter))
    : null;

  return (
    <div className="app">
      <div className="header">
        <span className="header-title">Заказы</span>
        {filtered != null && (
          <span style={{ fontSize: 13, color: 'var(--text-muted)' }}>
            {filtered.length}
          </span>
        )}
      </div>

      {/* Filter chips */}
      <div style={{
        display: 'flex', gap: 6, padding: '10px 16px',
        overflowX: 'auto', borderBottom: '1px solid var(--border)',
        scrollbarWidth: 'none',
      }}>
        {statuses.map(s => (
          <button
            key={s}
            onClick={() => setFilter(s)}
            style={{
              flexShrink: 0, padding: '5px 12px', borderRadius: 99, fontSize: 12,
              fontWeight: 600, border: '1.5px solid',
              borderColor: filter === s ? 'var(--blue)' : 'var(--border)',
              background: filter === s ? 'var(--blue)' : 'transparent',
              color: filter === s ? '#fff' : 'var(--text-muted)',
            }}
          >
            {s === 'all' ? 'Все' : s}
          </button>
        ))}
      </div>

      <div className="page" style={{ paddingTop: 12, paddingBottom: 90 }}>
        {filtered == null && (
          <div style={{ textAlign: 'center', color: 'var(--text-muted)', padding: 32 }}>
            Загрузка...
          </div>
        )}
        {filtered != null && filtered.length === 0 && (
          <div style={{ textAlign: 'center', color: 'var(--text-muted)', padding: 32 }}>
            Нет заказов
          </div>
        )}
        {filtered?.map(order => {
          const statusColor = STATUS_COLORS[order.status] ?? '#6B7A99';
          const date = order.datetime ? order.datetime.slice(0, 10) : '';
          const client = order.client_username
            ? `@${order.client_username}`
            : order.client_name || order.client_tg_id;

          return (
            <div
              key={order.id}
              style={{
                background: 'var(--surface)', borderRadius: 'var(--radius)',
                border: '1px solid var(--border)', padding: '12px 14px',
                marginBottom: 8, cursor: 'default',
              }}
            >
              <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 4 }}>
                <span style={{ fontSize: 13, fontWeight: 700, color: 'var(--navy)' }}>
                  {order.id || '—'}
                </span>
                <span style={{
                  fontSize: 11, fontWeight: 700, color: statusColor,
                  background: statusColor + '18',
                  padding: '2px 8px', borderRadius: 99,
                }}>
                  {order.status}
                </span>
              </div>
              <div style={{ fontSize: 13, color: 'var(--text-muted)', marginBottom: 2 }}>
                {client} · {date}
              </div>
              {order.items && (
                <div style={{
                  fontSize: 12, color: 'var(--text)', marginTop: 4,
                  display: '-webkit-box', WebkitLineClamp: 2,
                  WebkitBoxOrient: 'vertical', overflow: 'hidden',
                }}>
                  {order.items}
                </div>
              )}
              {order.total && (
                <div style={{ fontSize: 13, fontWeight: 700, color: 'var(--navy)', marginTop: 6 }}>
                  {order.total}
                </div>
              )}
            </div>
          );
        })}
      </div>

      <StaffBottomNav />
    </div>
  );
}
