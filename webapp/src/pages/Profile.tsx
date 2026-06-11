import { useState } from 'react';

export const PROFILE_KEY = 'alba_profile';

export interface UserProfile {
  fullName: string;
  phone: string;
  organization: string;
  position: string;
  username: string;
}

export function loadProfile(): UserProfile | null {
  try {
    const raw = localStorage.getItem(PROFILE_KEY);
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

function saveProfile(p: UserProfile) {
  localStorage.setItem(PROFILE_KEY, JSON.stringify(p));
}

const tgUser = window.Telegram?.WebApp?.initDataUnsafe?.user;

export function Profile() {
  const saved = loadProfile();
  const [editing, setEditing] = useState(!saved);

  const [form, setForm] = useState<UserProfile>(saved ?? {
    fullName: tgUser ? `${tgUser.first_name}${tgUser.last_name ? ' ' + tgUser.last_name : ''}` : '',
    phone: '',
    organization: '',
    position: '',
    username: tgUser?.username ? `@${tgUser.username}` : '',
  });

  function set(field: keyof UserProfile, value: string) {
    setForm(prev => ({ ...prev, [field]: value }));
  }

  function handleSave() {
    if (!form.fullName.trim()) return;
    saveProfile(form);
    setEditing(false);
  }

  if (!editing && saved) {
    return (
      <div className="page">
        <div className="profile-card">
          <div className="profile-card__avatar">
            {form.fullName.trim().charAt(0).toUpperCase() || '?'}
          </div>
          <div className="profile-card__name">{form.fullName}</div>
          {form.username && (
            <div className="profile-card__username">{form.username}</div>
          )}
        </div>

        <div className="profile-section">
          <div className="profile-section__title">Контакты</div>
          <ProfileRow label="Телефон" value={form.phone || '—'} />
          <ProfileRow label="Telegram" value={form.username || '—'} />
        </div>

        <div className="profile-section">
          <div className="profile-section__title">Организация</div>
          <ProfileRow label="Название" value={form.organization || '—'} />
          <ProfileRow label="Должность" value={form.position || '—'} />
        </div>

        <button
          className="btn-outline"
          style={{ marginTop: 24, width: '100%' }}
          onClick={() => setEditing(true)}
        >
          Редактировать
        </button>
      </div>
    );
  }

  return (
    <div className="page">
      <div className="section-heading">Личные данные</div>

      <label className="input-label">Имя и фамилия *</label>
      <input
        className="input"
        value={form.fullName}
        onChange={e => set('fullName', e.target.value)}
        placeholder="Иван Иванов"
      />

      <label className="input-label" style={{ marginTop: 14 }}>Номер телефона</label>
      <input
        className="input"
        type="tel"
        value={form.phone}
        onChange={e => set('phone', e.target.value)}
        placeholder="+998 90 000 00 00"
      />

      <div className="section-heading" style={{ marginTop: 20 }}>Организация</div>

      <label className="input-label">Название организации</label>
      <input
        className="input"
        value={form.organization}
        onChange={e => set('organization', e.target.value)}
        placeholder="Лаборатория / клиника"
      />

      <label className="input-label" style={{ marginTop: 14 }}>Должность</label>
      <input
        className="input"
        value={form.position}
        onChange={e => set('position', e.target.value)}
        placeholder="Лаборант, Зав. лабораторией…"
      />

      <label className="input-label" style={{ marginTop: 14 }}>Telegram</label>
      <input
        className="input"
        value={form.username}
        readOnly
        style={{ color: 'var(--text-muted)', background: 'var(--surface)' }}
      />

      <button
        className="btn-primary"
        style={{ marginTop: 28, width: '100%' }}
        disabled={!form.fullName.trim()}
        onClick={handleSave}
      >
        Сохранить
      </button>

      {saved && (
        <button
          className="btn-outline"
          style={{ marginTop: 12, width: '100%' }}
          onClick={() => { setForm(saved); setEditing(false); }}
        >
          Отмена
        </button>
      )}
    </div>
  );
}

function ProfileRow({ label, value }: { label: string; value: string }) {
  return (
    <div className="profile-row">
      <span className="profile-row__label">{label}</span>
      <span className="profile-row__value">{value}</span>
    </div>
  );
}
