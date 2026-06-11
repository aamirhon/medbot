import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { apiFetch } from '../api';

interface StaffPanelProps {
  role: string;
  telegramId: number;
  onOpenCatalog: () => void;
}

interface Counts {
  total: number;
  awaiting_payment: number;
  warehouse: number;
  in_transit: number;
  delivered_today: number;
  clients: number;
  escalations: number;
}

const ROLE_LABELS: Record<string, string> = {
  owner: 'Владелец',
  operator: 'Оператор',
  manager: 'Менеджер',
};

export function StaffPanel({ role, telegramId, onOpenCatalog }: StaffPanelProps) {
  const navigate = useNavigate();
  const [counts, setCounts] = useState<Counts | null>(null);

  useEffect(() => {
    Promise.all([
      apiFetch('/staff/orders').then(r => r.json()).catch(() => []),
      apiFetch('/staff/clients').then(r => r.json()).catch(() => []),
      apiFetch('/staff/escalations').then(r => r.json()).catch(() => []),
    ]).then(([orders, clients, escalations]) => {
      const today = new Date().toISOString().slice(0, 10);
      setCounts({
        total:            orders.length,
        awaiting_payment: orders.filter((o: any) => o.status === 'Новый' || o.status === 'Не оплачено').length,
        warehouse:        orders.filter((o: any) => o.status === 'Принят складом').length,
        in_transit:       orders.filter((o: any) => o.status === 'В пути').length,
        delivered_today:  orders.filter((o: any) => o.status === 'Доставлен' && o.datetime?.startsWith(today)).length,
        clients:          clients.length,
        escalations:      escalations.length,
      });
    });
  }, [telegramId]);

  const tiles = [
    { emoji: '📋', label: 'Активные заказы',     count: counts?.total,            path: '/staff/orders' },
    { emoji: '⏳', label: 'Ожидают оплаты',       count: counts?.awaiting_payment, path: '/staff/orders' },
    { emoji: '📦', label: 'На складе',             count: counts?.warehouse,        path: '/staff/orders' },
    { emoji: '🚚', label: 'В пути',                count: counts?.in_transit,       path: '/staff/orders' },
    { emoji: '✅', label: 'Доставлено сегодня',    count: counts?.delivered_today,  path: '/staff/orders' },
  ];

  return (
    <div className="app">
      <div className="header">
        <span className="header-title">Albatros Staff Panel</span>
        <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
          <button
            onClick={onOpenCatalog}
            style={{
              fontSize: 12, padding: '4px 10px', borderRadius: 99,
              border: '1px solid var(--blue)', color: 'var(--blue)',
              background: 'transparent', cursor: 'pointer', fontWeight: 600,
            }}
          >
            🛍 Каталог
          </button>
          <span style={{ fontSize: 13, color: 'var(--text-muted)', background: 'var(--surface)', padding: '3px 10px', borderRadius: 99 }}>
            {ROLE_LABELS[role] ?? role}
          </span>
        </div>
      </div>

      <div className="page" style={{ paddingBottom: 90 }}>
        {/* Order stats */}
        <div style={{ marginBottom: 16 }}>
          {tiles.map(t => (
            <div
              key={t.label}
              onClick={() => navigate(t.path)}
              style={{
                display: 'flex', alignItems: 'center', justifyContent: 'space-between',
                padding: '13px 16px', background: 'var(--surface)', borderRadius: 'var(--radius)',
                marginBottom: 8, cursor: 'pointer', border: '1px solid var(--border)',
              }}
            >
              <span style={{ fontSize: 15 }}>{t.emoji} {t.label}</span>
              <span style={{
                background: 'var(--blue)', color: '#fff',
                borderRadius: 99, minWidth: 24, height: 24,
                display: 'flex', alignItems: 'center', justifyContent: 'center',
                fontSize: 12, fontWeight: 700, padding: '0 7px',
              }}>
                {counts == null ? '…' : (t.count ?? 0)}
              </span>
            </div>
          ))}
        </div>

        {/* Clients */}
        <div
          onClick={() => navigate('/staff/clients')}
          style={{
            display: 'flex', alignItems: 'center', justifyContent: 'space-between',
            padding: '13px 16px', background: 'var(--surface)', borderRadius: 'var(--radius)',
            marginBottom: 8, cursor: 'pointer', border: '1px solid var(--border)',
          }}
        >
          <span style={{ fontSize: 15 }}>👥 {role === 'manager' ? 'Мои клиенты' : 'Все клиенты'}</span>
          <span style={{
            background: 'var(--navy)', color: '#fff',
            borderRadius: 99, minWidth: 24, height: 24,
            display: 'flex', alignItems: 'center', justifyContent: 'center',
            fontSize: 12, fontWeight: 700, padding: '0 7px',
          }}>
            {counts == null ? '…' : (counts.clients ?? 0)}
          </span>
        </div>

        {/* Escalations */}
        <div
          onClick={() => navigate('/staff/escalations')}
          style={{
            display: 'flex', alignItems: 'center', justifyContent: 'space-between',
            padding: '13px 16px', background: 'var(--surface)', borderRadius: 'var(--radius)',
            marginBottom: 8, cursor: 'pointer', border: '1px solid var(--border)',
            ...(counts && counts.escalations > 0 ? { borderColor: 'var(--warning)' } : {}),
          }}
        >
          <span style={{ fontSize: 15 }}>❓ Вопросы</span>
          <span style={{
            background: counts && counts.escalations > 0 ? 'var(--warning)' : 'var(--silver)',
            color: '#fff',
            borderRadius: 99, minWidth: 24, height: 24,
            display: 'flex', alignItems: 'center', justifyContent: 'center',
            fontSize: 12, fontWeight: 700, padding: '0 7px',
          }}>
            {counts == null ? '…' : (counts.escalations ?? 0)}
          </span>
        </div>
      </div>

      <StaffBottomNav />
    </div>
  );
}

export function StaffBottomNav() {
  const navigate = useNavigate();
  const path = window.location.pathname;

  const tabs = [
    { icon: '📋', label: 'Заказы',    path: '/staff/orders' },
    { icon: '👥', label: 'Клиенты',   path: '/staff/clients' },
    { icon: '❓', label: 'Вопросы',   path: '/staff/escalations' },
    { icon: '👤', label: 'Профиль',   path: '/staff/profile' },
  ];

  return (
    <nav style={{
      position: 'fixed', bottom: 0, left: 0, right: 0, maxWidth: 'var(--container-max, 480px)', margin: '0 auto',
      display: 'flex', background: '#fff', borderTop: '1px solid var(--border)',
      padding: '6px 0 8px', zIndex: 200,
    }}>
      {tabs.map(t => (
        <button
          key={t.path}
          onClick={() => navigate(t.path)}
          style={{
            flex: 1, display: 'flex', flexDirection: 'column', alignItems: 'center',
            gap: 2, fontSize: 20, border: 'none', background: 'none', cursor: 'pointer',
            color: path.startsWith(t.path) ? 'var(--blue)' : 'var(--text-muted)',
          }}
        >
          <span>{t.icon}</span>
          <span style={{ fontSize: 10 }}>{t.label}</span>
        </button>
      ))}
    </nav>
  );
}
