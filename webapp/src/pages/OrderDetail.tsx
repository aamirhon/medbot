import { useEffect, useRef, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import type { OrderDetailResponse } from '../types';
import type { DetailedStatus } from '../components/DeliveryTracker';
import { useOrders } from '../hooks/useOrders';
import { DeliveryTracker } from '../components/DeliveryTracker';
import { useTelegramBackButton } from '../hooks/useTelegramBackButton';
import { apiFetch } from '../api';

interface Props {
  initData: string;
}

// Sheet column indices (multi-row operational tab format)
const COL = {
  DATETIME:  1,
  NAME:      4,
  CATEGORY:  5,
  QTY:       8,
  PACK_SIZE: 10,
  PRICE:     11,
  NOTE:      12,
};

function fmt(n: number) {
  return n.toLocaleString('ru-RU');
}

export function OrderDetail({ initData }: Props) {
  useTelegramBackButton();
  const { orderId } = useParams<{ orderId: string }>();
  const navigate = useNavigate();
  const { fetchOrder, cancelOrder, loading, error } = useOrders(initData);

  const [order, setOrder]               = useState<OrderDetailResponse | null>(null);
  const [detailedStatus, setDetailed]   = useState<DetailedStatus | null>(null);
  const [cancelling, setCancelling]     = useState(false);
  const [cancelError, setCancelError]   = useState<string | null>(null);
  const [cancelled, setCancelled]       = useState(false);

  const pollRef = useRef<ReturnType<typeof setInterval> | null>(null);

  // ── Fetch detail rows ────────────────────────────────────────────────────
  useEffect(() => {
    if (!orderId) return;
    fetchOrder(orderId).then((data: OrderDetailResponse | null) => {
      if (data) setOrder(data);
    });
  }, [orderId]);

  // ── Poll live status every 30 s ──────────────────────────────────────────
  useEffect(() => {
    if (!orderId) return;

    const poll = async () => {
      try {
        const res = await apiFetch(`/orders/${orderId}/status`);
        if (res.ok) {
          const data: DetailedStatus = await res.json();
          setDetailed(data);
        }
      } catch {
        // ignore poll errors silently
      }
    };

    poll(); // immediate first call
    pollRef.current = setInterval(poll, 30_000);
    return () => {
      if (pollRef.current) clearInterval(pollRef.current);
    };
  }, [orderId, initData]);

  const handleCancel = async () => {
    if (!orderId || !window.confirm('Отменить заказ?')) return;
    setCancelling(true);
    setCancelError(null);
    const ok = await cancelOrder(orderId);
    setCancelling(false);
    if (ok) {
      setCancelled(true);
    } else {
      setCancelError('Не удалось отменить заказ. Возможно, он уже принят складом.');
    }
  };

  if (loading && !order) {
    return (
      <div className="page" style={{ display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
        <div className="spinner" />
      </div>
    );
  }

  if (error || !order) {
    return (
      <div className="page">
        <div className="error-msg" style={{ marginTop: 24 }}>
          {error ? 'Не удалось загрузить заказ' : 'Заказ не найден'}
        </div>
        <button className="btn-secondary" style={{ marginTop: 16 }} onClick={() => navigate('/history', { replace: true })}>
          Вернуться к заказам
        </button>
      </div>
    );
  }

  const rows = order.rows;
  const firstRow = rows[0] ?? [];
  const datetime = firstRow[COL.DATETIME] ?? '';
  const note     = firstRow[COL.NOTE] ?? '';

  // Allow cancel only if not yet paid (stage <= 2 or no detailed status yet)
  const canCancel = !cancelled && (
    detailedStatus ? detailedStatus.stage <= 2 && !detailedStatus.paid
                   : order.status === 'sent'
  );

  const total = rows.reduce((sum, row) => {
    const price = parseFloat(row[COL.PRICE]) || 0;
    const qty   = parseInt(row[COL.QTY]) || 0;
    return sum + price * qty;
  }, 0);

  // Group rows by category
  const grouped: Record<string, string[][]> = {};
  for (const row of rows) {
    const key = row[COL.CATEGORY] || 'Прочее';
    if (!grouped[key]) grouped[key] = [];
    grouped[key].push(row);
  }
  const categoryKeys = Object.keys(grouped);

  return (
    <div style={{ display: 'flex', flexDirection: 'column', height: '100%' }}>
      <div className="page" style={{ flex: 1, overflowY: 'auto', paddingBottom: canCancel ? '161px' : '80px' }}>
        {/* Header */}
        <div style={{ display: 'flex', alignItems: 'center', gap: 12, marginBottom: 16 }}>
          <button
            style={{ background: 'none', border: 'none', cursor: 'pointer', padding: 0, color: 'var(--navy)', fontSize: 20 }}
            onClick={() => navigate(-1)}
          >
            ←
          </button>
          <div>
            <div style={{ fontWeight: 700, fontSize: 16 }}>{orderId}</div>
            <div style={{ fontSize: 12, color: 'var(--text-muted)' }}>{datetime.slice(0, 16)}</div>
          </div>
        </div>

        {/* Status tracker */}
        {cancelled ? (
          <div className="warning-banner" style={{ background: 'rgba(231,76,60,0.08)', borderColor: '#e74c3c', color: '#c0392b' }}>
            Заказ отменён
          </div>
        ) : (
          <DeliveryTracker status={order.status} detailedStatus={detailedStatus} />
        )}

        {/* Order items */}
        <div className="section-heading" style={{ marginTop: 20 }}>Состав заказа</div>
        <div className="confirm-summary">
          {categoryKeys.map(cat => (
            <div key={cat}>
              {categoryKeys.length > 1 && (
                <div style={{ fontSize: 11, fontWeight: 600, color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: '0.05em', padding: '6px 0 4px' }}>
                  {cat}
                </div>
              )}
              {grouped[cat].map((row, i) => {
                const price    = parseFloat(row[COL.PRICE]) || 0;
                const qty      = parseInt(row[COL.QTY]) || 1;
                const packSize = row[COL.PACK_SIZE];
                return (
                  <div key={i} className="confirm-row">
                    <span className="confirm-row__label">
                      {row[COL.NAME]}{packSize ? ` (${packSize})` : ''} × {row[COL.QTY]}
                    </span>
                    <span className="confirm-row__value">
                      {price > 0 ? `${fmt(price * qty)} сум` : 'По запросу'}
                    </span>
                  </div>
                );
              })}
            </div>
          ))}
          {total > 0 && (
            <>
              <div className="divider" />
              <div className="confirm-row">
                <span className="confirm-row__label" style={{ fontWeight: 700 }}>Итого</span>
                <span className="confirm-row__value" style={{ color: 'var(--navy)' }}>
                  {fmt(total)} сум
                </span>
              </div>
            </>
          )}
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
            <div style={{ fontSize: 14, color: '#2C3E6B', lineHeight: 1.5, wordBreak: 'break-word', whiteSpace: 'pre-wrap', overflowWrap: 'anywhere' }}>
              {note}
            </div>
          </div>
        )}

        {cancelError && <div className="error-msg" style={{ marginTop: 12 }}>{cancelError}</div>}
      </div>

      {canCancel && (
        <div className="bottom-bar">
          <button
            className="btn-secondary"
            style={{ color: '#e74c3c', borderColor: '#e74c3c' }}
            onClick={handleCancel}
            disabled={cancelling}
          >
            {cancelling ? 'Отмена…' : 'Отменить заказ'}
          </button>
        </div>
      )}
    </div>
  );
}
