import { useEffect, useState } from 'react';
import { StaffBottomNav } from '../StaffPanel';
import { apiFetch } from '../../api';

interface StaffClientsProps {
  telegramId: number;
  role: string;
}

interface Client {
  telegram_id: number;
  username: string;
  full_name: string;
  added_at: string;
  manager_id: number | null;
  manager_username?: string;
}

export function StaffClients({ telegramId, role }: StaffClientsProps) {
  const [clients, setClients] = useState<Client[] | null>(null);
  const [search, setSearch] = useState('');

  useEffect(() => {
    apiFetch('/staff/clients')
      .then(r => r.json())
      .catch(() => [])
      .then(setClients);
  }, [telegramId]);

  const filtered = clients
    ? clients.filter(c => {
        if (!search) return true;
        const q = search.toLowerCase();
        return (
          c.username?.toLowerCase().includes(q) ||
          c.full_name?.toLowerCase().includes(q) ||
          String(c.telegram_id).includes(q)
        );
      })
    : null;

  return (
    <div className="app">
      <div className="header">
        <span className="header-title">
          {role === 'manager' ? 'Мои клиенты' : 'Все клиенты'}
        </span>
        {filtered != null && (
          <span style={{ fontSize: 13, color: 'var(--text-muted)' }}>
            {filtered.length}
          </span>
        )}
      </div>

      {/* Search */}
      <div style={{ padding: '10px 16px', borderBottom: '1px solid var(--border)' }}>
        <input
          type="text"
          placeholder="Поиск по имени, username, ID..."
          value={search}
          onChange={e => setSearch(e.target.value)}
          style={{
            width: '100%', padding: '9px 12px', fontSize: 14,
            border: '1.5px solid var(--border)', borderRadius: 'var(--radius-sm)',
            background: 'var(--surface)', color: 'var(--text)', outline: 'none',
          }}
        />
      </div>

      <div className="page" style={{ paddingTop: 12, paddingBottom: 90 }}>
        {filtered == null && (
          <div style={{ textAlign: 'center', color: 'var(--text-muted)', padding: 32 }}>
            Загрузка...
          </div>
        )}
        {filtered != null && filtered.length === 0 && (
          <div style={{ textAlign: 'center', color: 'var(--text-muted)', padding: 32 }}>
            Клиенты не найдены
          </div>
        )}
        {filtered?.map(client => {
          const name = client.full_name || client.username || String(client.telegram_id);
          const sub = client.username ? `@${client.username} · ${client.telegram_id}` : String(client.telegram_id);
          const addedDate = client.added_at ? client.added_at.slice(0, 10) : '';

          return (
            <div
              key={client.telegram_id}
              style={{
                display: 'flex', alignItems: 'center',
                background: 'var(--surface)', borderRadius: 'var(--radius)',
                border: '1px solid var(--border)', padding: '12px 14px',
                marginBottom: 8, gap: 12,
              }}
            >
              {/* Avatar */}
              <div style={{
                width: 40, height: 40, borderRadius: '50%',
                background: 'var(--blue)', color: '#fff',
                display: 'flex', alignItems: 'center', justifyContent: 'center',
                fontSize: 16, fontWeight: 700, flexShrink: 0,
              }}>
                {name.charAt(0).toUpperCase()}
              </div>

              <div style={{ flex: 1, minWidth: 0 }}>
                <div style={{ fontSize: 14, fontWeight: 700, color: 'var(--text)', marginBottom: 2 }}>
                  {name}
                </div>
                <div style={{ fontSize: 12, color: 'var(--text-muted)' }}>
                  {sub}
                </div>
                {role !== 'manager' && client.manager_username && (
                  <div style={{ fontSize: 11, color: 'var(--teal)', marginTop: 2 }}>
                    Менеджер: @{client.manager_username}
                  </div>
                )}
              </div>

              {addedDate && (
                <div style={{ fontSize: 11, color: 'var(--text-muted)', flexShrink: 0 }}>
                  {addedDate}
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
