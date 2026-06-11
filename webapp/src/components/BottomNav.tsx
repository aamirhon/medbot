import { useLocation, useNavigate } from 'react-router-dom';

interface Props {
  cartCount: number;
}

function IconHome({ active }: { active: boolean }) {
  return (
    <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={active ? 2 : 1.7} strokeLinecap="round" strokeLinejoin="round">
      <path d="M3 9.5L12 3l9 6.5V20a1 1 0 01-1 1H5a1 1 0 01-1-1V9.5z" />
      <path d="M9 21V12h6v9" />
    </svg>
  );
}

function IconCart({ active }: { active: boolean }) {
  return (
    <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={active ? 2 : 1.7} strokeLinecap="round" strokeLinejoin="round">
      <path d="M6 2L3 6v14a2 2 0 002 2h14a2 2 0 002-2V6l-3-4z" />
      <line x1="3" y1="6" x2="21" y2="6" />
      <path d="M16 10a4 4 0 01-8 0" />
    </svg>
  );
}

function IconCalendar({ active }: { active: boolean }) {
  return (
    <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={active ? 2 : 1.7} strokeLinecap="round" strokeLinejoin="round">
      <rect x="3" y="4" width="18" height="18" rx="2" ry="2" />
      <line x1="16" y1="2" x2="16" y2="6" />
      <line x1="8" y1="2" x2="8" y2="6" />
      <line x1="3" y1="10" x2="21" y2="10" />
      <rect x="7" y="14" width="3" height="3" rx="0.5" />
      <rect x="14" y="14" width="3" height="3" rx="0.5" />
    </svg>
  );
}

function IconFinance({ active }: { active: boolean }) {
  return (
    <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={active ? 2 : 1.7} strokeLinecap="round" strokeLinejoin="round">
      <circle cx="12" cy="12" r="9" />
      <path d="M12 6v12M9 9c0-1.1.9-2 2-2h2.5A1.5 1.5 0 0115 8.5v0A1.5 1.5 0 0113.5 10h-3A1.5 1.5 0 009 11.5v0A1.5 1.5 0 0010.5 13H14a1 1 0 011 1v.5a1.5 1.5 0 01-1.5 1.5H11a2 2 0 01-2-2" />
    </svg>
  );
}

function IconProfile({ active }: { active: boolean }) {
  return (
    <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={active ? 2 : 1.7} strokeLinecap="round" strokeLinejoin="round">
      <path d="M20 21v-2a4 4 0 00-4-4H8a4 4 0 00-4 4v2" />
      <circle cx="12" cy="7" r="4" />
    </svg>
  );
}

const TABS = [
  { path: '/',            label: 'Главная',  Icon: IconHome,     badge: null },
  { path: '/cart',        label: 'Корзина',  Icon: IconCart,     badge: 'cart' },
  { path: '/reservations',label: 'Бронь',    Icon: IconCalendar, badge: null },
  { path: '/finances',    label: 'Финансы',  Icon: IconFinance,  badge: null },
  { path: '/profile',     label: 'Профиль',  Icon: IconProfile,  badge: null },
] as const;

export function BottomNav({ cartCount }: Props) {
  const location = useLocation();
  const navigate = useNavigate();

  function isActive(path: string) {
    if (path === '/') {
      return location.pathname === '/' || location.pathname.startsWith('/analyzer/');
    }
    return location.pathname.startsWith(path);
  }

  return (
    <nav className="bottom-nav">
      {TABS.map(({ path, label, Icon, badge }) => {
        const active = isActive(path);
        const count = badge === 'cart' ? cartCount : 0;
        return (
          <button
            key={path}
            className={`bottom-nav__tab${active ? ' bottom-nav__tab--active' : ''}`}
            onClick={() => navigate(path)}
          >
            <span className="bottom-nav__icon">
              <Icon active={active} />
            </span>
            {count > 0 && (
              <span className="bottom-nav__badge">{count > 99 ? '99+' : count}</span>
            )}
            <span className="bottom-nav__label">{label}</span>
          </button>
        );
      })}
    </nav>
  );
}
