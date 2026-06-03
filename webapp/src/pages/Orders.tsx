import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { useOrders } from '../context/OrdersContext';
import { useCart } from '../context/CartContext';
import { orderApi } from '../api';
import type { OrderListItem } from '../api';
import { getStatusLabel, getStatusColor } from '../utils/orderStatus';
import { formatMoney, formatDate } from '../utils/format';
import styles from './Orders.module.css';

export default function Orders() {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const { orders, loading, markOrdersSeen, refreshOrders } = useOrders();
  const { refreshCart } = useCart();

  const [confirmOrder, setConfirmOrder] = useState<OrderListItem | null>(null);
  const [reordering, setReordering] = useState(false);
  const [toast, setToast] = useState<{ msg: string; type: 'success' | 'error' } | null>(null);

  useEffect(() => {
    refreshOrders();
    markOrdersSeen();
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  function showToast(msg: string, type: 'success' | 'error') {
    setToast({ msg, type });
    setTimeout(() => setToast(null), 3000);
  }

  async function handleReorder(order: OrderListItem) {
    setConfirmOrder(null);
    setReordering(true);
    try {
      const result = await orderApi.reorder(order.id);
      if (result.added === 0) {
        showToast(t('orders.reorder_empty'), 'error');
        return;
      }
      if (result.skipped.length > 0) {
        showToast(
          t('orders.reorder_partial', { added: result.added, skipped: result.skipped.length }),
          'success',
        );
      } else {
        showToast(t('orders.reorder_success', { added: result.added }), 'success');
      }
      await refreshCart();
      navigate('/cart');
    } catch {
      showToast(t('orders.reorder_error'), 'error');
    } finally {
      setReordering(false);
    }
  }

  if (loading && orders === null) {
    return (
      <div className={styles.centered}>
        <div className={styles.spinner} />
      </div>
    );
  }

  if (!orders || orders.length === 0) {
    return (
      <div className={styles.centered}>
        <p className={styles.emptyText}>{t('no_orders')}</p>
        <button className={styles.toCatalogBtn} onClick={() => navigate('/catalog')}>
          {t('to_catalog')}
        </button>
      </div>
    );
  }

  return (
    <div className={styles.page}>
      {orders.map((order) => (
        <div
          key={order.id}
          className={styles.card}
          onClick={() => navigate(`/orders/${order.id}`)}
        >
          <div className={styles.cardTop}>
            <span className={styles.cardTitle}>
              {order.invoice_number
                ? `${t('order_number')} № ${order.invoice_number}`
                : `${t('order_number')} от ${formatDate(order.created_at)}`}
            </span>
            <span
              className={styles.statusBadge}
              style={{ background: getStatusColor(order.status) }}
            >
              {getStatusLabel(order.status, t)}
            </span>
          </div>
          <div className={styles.cardMid}>
            {order.items_count} {t('positions')} · {formatDate(order.created_at)}
          </div>
          <div className={styles.cardBot}>
            <span className={styles.cardAmount}>{formatMoney(order.total_amount)}</span>
            <div className={styles.cardActions}>
              <button
                className={styles.reorderBtn}
                onClick={(e) => {
                  e.stopPropagation();
                  if (order.items_count === 0) return;
                  setConfirmOrder(order);
                }}
              >
                {t('orders.reorder')}
              </button>
              <button
                className={styles.detailsBtn}
                onClick={(e) => {
                  e.stopPropagation();
                  navigate(`/orders/${order.id}`);
                }}
              >
                {t('details')}
              </button>
            </div>
          </div>
        </div>
      ))}

      {confirmOrder && (
        <div className={styles.confirmOverlay} onClick={() => setConfirmOrder(null)}>
          <div className={styles.confirmSheet} onClick={(e) => e.stopPropagation()}>
            <p className={styles.confirmTitle}>{t('orders.reorder')}</p>
            <p className={styles.confirmBody}>
              {t('orders.reorder_confirm_message', { count: confirmOrder.items_count })}
            </p>
            <div className={styles.confirmActions}>
              <button className={styles.confirmCancel} onClick={() => setConfirmOrder(null)}>
                {t('cancel')}
              </button>
              <button
                className={styles.confirmOk}
                disabled={reordering}
                onClick={() => handleReorder(confirmOrder)}
              >
                {t('to_cart')}
              </button>
            </div>
          </div>
        </div>
      )}

      {toast && (
        <div
          className={`${styles.toast} ${
            toast.type === 'success' ? styles.toastSuccess : styles.toastError
          }`}
        >
          {toast.msg}
        </div>
      )}
    </div>
  );
}
