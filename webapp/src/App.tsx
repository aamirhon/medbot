import { useState, useEffect } from 'react';
import { Routes, Route, Navigate, useLocation, useNavigate } from 'react-router-dom';
import { useTelegram } from './hooks/useTelegram';
import { useCart } from './hooks/useCart';
import { Home } from './pages/Home';
import { ReagentBrowser } from './pages/ReagentBrowser';
import { Cart } from './pages/Cart';
import { OrderConfirm } from './pages/OrderConfirm';
import { OrderHistory } from './pages/OrderHistory';
import { OrderDetail } from './pages/OrderDetail';
import { ComingSoon } from './pages/ComingSoon';
import { Reservations } from './pages/Reservations';
import { Profile } from './pages/Profile';
import { BottomNav } from './components/BottomNav';
import { LoadingScreen } from './components/LoadingScreen';
import { ErrorBoundary } from './components/ErrorBoundary';
import { StaffPanel, StaffBottomNav } from './pages/StaffPanel';
import { StaffOrders } from './pages/staff/StaffOrders';
import { StaffClients } from './pages/staff/StaffClients';
import { StaffEscalations } from './pages/staff/StaffEscalations';
import { apiFetch, DEV_TG_ID } from './api';
import './styles/globals.css';

// 'admin' — staff-роль нашей БД; owner/operator/manager оставлены на будущее
const STAFF_ROLES = ['admin', 'owner', 'operator', 'manager'];

const ROLE_LABELS: Record<string, string> = {
  owner: 'Владелец',
  operator: 'Оператор',
  manager: 'Менеджер',
};

function StaffProfile({ telegramId, role }: { telegramId: number; role: string }) {
  const navigate = useNavigate();
  return (
    <div className="app">
      <div className="header">
        <span className="header-title">Профиль</span>
      </div>
      <div className="page" style={{ paddingBottom: 90 }}>
        <div style={{
          background: 'var(--surface)', borderRadius: 'var(--radius)',
          border: '1px solid var(--border)', padding: '20px 16px',
          textAlign: 'center', marginBottom: 16,
        }}>
          <div style={{
            width: 56, height: 56, borderRadius: '50%', background: 'var(--blue)',
            color: '#fff', display: 'flex', alignItems: 'center', justifyContent: 'center',
            fontSize: 24, fontWeight: 700, margin: '0 auto 12px',
          }}>
            👤
          </div>
          <div style={{ fontSize: 15, fontWeight: 700, color: 'var(--navy)', marginBottom: 4 }}>
            {ROLE_LABELS[role] ?? role}
          </div>
          <div style={{ fontSize: 13, color: 'var(--text-muted)' }}>ID: {telegramId}</div>
        </div>
        <button
          onClick={() => navigate('/staff')}
          style={{
            width: '100%', padding: 13, borderRadius: 'var(--radius)',
            background: 'var(--blue)', color: '#fff', fontSize: 15, fontWeight: 700,
          }}
        >
          На главную
        </button>
      </div>
      <StaffBottomNav />
    </div>
  );
}

function AppShell() {
  const location = useLocation();
  const navigate = useNavigate();
  const { user, initData } = useTelegram();
  const {
    items, addItem, removeItem, updateQuantity,
    clearCart, getItemPrice, totalPrice, totalCount, getQuantity,
  } = useCart();

  const [note, setNote] = useState('');
  const [role, setRole] = useState<string | null>(null);
  const [roleChecked, setRoleChecked] = useState(false);
  const [viewMode, setViewMode] = useState<'staff' | 'client'>('staff');
  const [pingDone, setPingDone] = useState(false);
  const [catalogDone, setCatalogDone] = useState(false);
  const [loading, setLoading] = useState(true);

  // В dev-режиме (вне Telegram) работаем от имени VITE_DEV_TG_ID
  const telegramId = user?.id ?? (DEV_TG_ID ? Number(DEV_TG_ID) : null);

  // Warm up backend + track ping completion
  useEffect(() => {
    apiFetch('/health')
      .catch(() => {})
      .finally(() => setPingDone(true));
  }, []);

  // Prefetch catalog to warm backend cache
  useEffect(() => {
    apiFetch('/products')
      .catch(() => {})
      .finally(() => setCatalogDone(true));
  }, []);

  useEffect(() => {
    if (!telegramId) {
      setRoleChecked(true);
      return;
    }
    apiFetch('/me')
      .then(r => (r.ok ? r.json() : null))
      .then(data => { if (data?.role) setRole(data.role); })
      .catch(() => {})
      .finally(() => setRoleChecked(true));
  }, [telegramId]);

  // Hide loading when all three complete, or after 8s max
  useEffect(() => {
    const maxTimer = setTimeout(() => setLoading(false), 8000);
    return () => clearTimeout(maxTimer);
  }, []);

  useEffect(() => {
    if (roleChecked && pingDone && catalogDone) setLoading(false);
  }, [roleChecked, pingDone, catalogDone]);

  useEffect(() => {
    if (!roleChecked) return;
    if (role && STAFF_ROLES.includes(role) && !location.pathname.startsWith('/staff')) {
      navigate('/staff', { replace: true });
    }
  }, [roleChecked, role]);


  if (role && STAFF_ROLES.includes(role) && telegramId) {
    const openCatalog = () => { setViewMode('client'); navigate('/'); };
    const backToStaff = () => { setViewMode('staff'); navigate('/staff'); };

    if (viewMode === 'staff') {
      return (
        <>
          <LoadingScreen visible={loading} />
          <Routes>
          <Route path="/staff" element={
            <StaffPanel role={role} telegramId={telegramId} onOpenCatalog={openCatalog} />
          } />
          <Route path="/staff/orders" element={<StaffOrders telegramId={telegramId} />} />
          <Route path="/staff/clients" element={<StaffClients telegramId={telegramId} role={role} />} />
          <Route path="/staff/escalations" element={<StaffEscalations telegramId={telegramId} />} />
          <Route path="/staff/profile" element={<StaffProfile telegramId={telegramId} role={role} />} />
          <Route path="*" element={<Navigate to="/staff" replace />} />
        </Routes>
        </>
      );
    }

    // viewMode === 'client': staff browsing the catalog — show full client UI with back button
    return (
      <>
        <LoadingScreen visible={loading} />
        <button
          onClick={backToStaff}
          style={{
            position: 'fixed', top: 8, left: 8, zIndex: 300,
            background: 'var(--navy)', color: '#fff',
            border: 'none', borderRadius: 99, padding: '6px 14px',
            fontSize: 13, fontWeight: 700, cursor: 'pointer',
            boxShadow: '0 2px 8px rgba(0,0,0,0.18)',
          }}
        >
          ◀ Staff Panel
        </button>
        <div className="app">
        <Routes>
          <Route path="/" element={<Home />} />
          <Route
            path="/analyzer/:analyzerId"
            element={
              <ReagentBrowser
                addItem={addItem}
                getQuantity={getQuantity}
                updateQuantity={updateQuantity}
              />
            }
          />
          <Route
            path="/cart"
            element={
              <ErrorBoundary>
                <Cart
                  items={items}
                  note={note}
                  setNote={setNote}
                  getItemPrice={getItemPrice}
                  removeItem={removeItem}
                  updateQuantity={updateQuantity}
                  clearCart={clearCart}
                />
              </ErrorBoundary>
            }
          />
          <Route
            path="/confirm"
            element={
              <OrderConfirm
                items={items}
                note={note}
                user={user}
                initData={initData}
                getItemPrice={getItemPrice}
                totalPrice={totalPrice}
                clearCart={clearCart}
              />
            }
          />
          <Route path="/history" element={<OrderHistory initData={initData} />} />
          <Route path="/order/:orderId" element={<OrderDetail initData={initData} />} />
          <Route path="/reservations" element={<ErrorBoundary><Reservations addItem={addItem} /></ErrorBoundary>} />
          <Route path="/finances" element={<ComingSoon title="Финансы" />} />
          <Route path="/profile" element={<Profile />} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
        </div>
        <BottomNav cartCount={totalCount} />
      </>
    );
  }

  return (
    <>
      <LoadingScreen visible={loading} />
      <div className="app">
      <Routes>
        <Route path="/" element={<Home />} />
        <Route
          path="/analyzer/:analyzerId"
          element={
            <ReagentBrowser
              addItem={addItem}
              getQuantity={getQuantity}
              updateQuantity={updateQuantity}
            />
          }
        />
        <Route
          path="/cart"
          element={
            <ErrorBoundary>
              <Cart
                items={items}
                note={note}
                setNote={setNote}
                getItemPrice={getItemPrice}
                removeItem={removeItem}
                updateQuantity={updateQuantity}
                clearCart={clearCart}
              />
            </ErrorBoundary>
          }
        />
        <Route
          path="/confirm"
          element={
            <OrderConfirm
              items={items}
              note={note}
              user={user}
              initData={initData}
              getItemPrice={getItemPrice}
              totalPrice={totalPrice}
              clearCart={clearCart}
            />
          }
        />
        <Route path="/history" element={<OrderHistory initData={initData} />} />
        <Route path="/order/:orderId" element={<OrderDetail initData={initData} />} />
        <Route path="/reservations" element={<ErrorBoundary><Reservations addItem={addItem} /></ErrorBoundary>} />
        <Route path="/finances" element={<ComingSoon title="Финансы" />} />
        <Route path="/profile" element={<Profile />} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
      </div>

      <BottomNav cartCount={totalCount} />
    </>
  );
}

export default function App() {
  return <AppShell />;
}
