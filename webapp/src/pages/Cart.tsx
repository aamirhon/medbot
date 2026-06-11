import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import type { CartItem } from '../types';
import { useTelegramBackButton } from '../hooks/useTelegramBackButton';
import { useReservations } from '../hooks/useReservations';
import { useTelegram } from '../hooks/useTelegram';

interface Props {
  items: CartItem[];
  updateQuantity: (id: string, qty: number) => void;
  removeItem: (id: string) => void;
  clearCart: () => void;
  getItemPrice: (item: CartItem) => number;
  note: string;
  setNote: (n: string) => void;
}

function fmt(n: number) {
  if (!Number.isFinite(n)) return '—';
  return n.toLocaleString('ru-RU');
}

function wordForm(n: number, one: string, few: string, many: string) {
  const mod10 = n % 10;
  const mod100 = n % 100;
  if (mod100 >= 11 && mod100 <= 19) return `${n} ${many}`;
  if (mod10 === 1) return `${n} ${one}`;
  if (mod10 >= 2 && mod10 <= 4) return `${n} ${few}`;
  return `${n} ${many}`;
}

export function Cart({
  items: rawItems, updateQuantity, removeItem, clearCart,
  getItemPrice, note, setNote,
}: Props) {
  useTelegramBackButton();
  const navigate = useNavigate();
  const { createReservation } = useReservations();
  const { user } = useTelegram();

  // Drop any items that somehow have a missing/null product object.
  // This guards against stale localStorage data or items loaded from old
  // reservations that pre-date the current Product schema.
  const items = rawItems.filter(i => i?.product?.id);

  const allIds = items.map(i => i.product.id);
  const [selected, setSelected] = useState<Set<string>>(new Set(allIds));
  const [openGroups, setOpenGroups] = useState<Set<string>>(new Set());

  // Keep selection in sync when cart items change
  useEffect(() => {
    setSelected(prev => {
      const next = new Set<string>();
      for (const id of allIds) {
        if (prev.has(id)) next.add(id);
      }
      return next;
    });
  }, [items.length]);

  // Group by category
  const groups: Record<string, CartItem[]> = {};
  for (const item of items) {
    const cat = item.product.category;
    if (!groups[cat]) groups[cat] = [];
    groups[cat].push(item);
  }

  const selectedItems = items.filter(i => selected.has(i.product.id));
  const selectedTotal = selectedItems.reduce(
    (sum, i) => sum + getItemPrice(i) * i.quantity, 0
  );
  const selectedCount = selectedItems.reduce((s, i) => s + i.quantity, 0);

  const allSelected = allIds.every(id => selected.has(id));

  function toggleAll() {
    if (allSelected) {
      setSelected(new Set());
    } else {
      setSelected(new Set(allIds));
    }
  }

  function toggleItem(id: string) {
    setSelected(prev => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }

  function deleteSelected() {
    if (selected.size === 0) return;
    if (!confirm(`Удалить ${wordForm(selected.size, 'позицию', 'позиции', 'позиций')}?`)) return;
    for (const id of selected) removeItem(id);
  }

  function toggleGroup(key: string) {
    setOpenGroups(prev => {
      const next = new Set(prev);
      if (next.has(key)) next.delete(key);
      else next.add(key);
      return next;
    });
  }

  const hasZeroPriceItems = selectedItems.some(item => getItemPrice(item) === 0);

  if (items.length === 0) {
    return (
      <div className="page empty-state">
        <div className="empty-state__icon">🛒</div>
        <div className="empty-state__title">Корзина пуста</div>
        <p>Добавьте товары из каталога</p>
        <button className="btn-primary" style={{ marginTop: 24 }} onClick={() => navigate('/')}>
          Перейти в каталог
        </button>
      </div>
    );
  }

  return (
    <div style={{ display: 'flex', flexDirection: 'column', height: '100%' }}>
      {/* Header row */}
      <div className="cart-v2__header">
        <label className="cart-checkbox">
          <input type="checkbox" checked={allSelected} onChange={toggleAll} />
          <span>Выбрать все</span>
        </label>
        <div style={{ display: 'flex', gap: 16 }}>
          {selected.size > 0 && (
            <button className="cart-v2__action-btn cart-v2__action-btn--danger" onClick={deleteSelected}>
              Удалить ({selected.size})
            </button>
          )}
          <button
            className="cart-v2__action-btn cart-v2__action-btn--danger"
            onClick={() => { if (confirm('Очистить корзину?')) clearCart(); }}
          >
            Очистить всё
          </button>
        </div>
      </div>

      <div className="page" style={{ flex: 1, paddingTop: 0, paddingBottom: 'calc(180px + env(safe-area-inset-bottom))' }}>
        {Object.entries(groups).map(([cat, groupItems]) => {
          const groupSelected = groupItems.filter(i => selected.has(i.product.id));
          const groupTotal = groupSelected.reduce((s, i) => s + getItemPrice(i) * i.quantity, 0);
          const isOpen = openGroups.has(cat);

          return (
            <div key={cat} className="cart-v2__group">
              <button className="cart-v2__group-header" onClick={() => toggleGroup(cat)}>
                <span className="cart-v2__group-name">{cat}</span>
                <span className="cart-v2__group-meta">
                  {wordForm(groupItems.length, 'позиция', 'позиции', 'позиций')}
                  {groupTotal > 0 && ` · ${fmt(groupTotal)} сум`}
                </span>
                <span className="cart-v2__chevron">{isOpen ? '▲' : '▼'}</span>
              </button>

              {!isOpen && groupItems.map(item => {
                const lineTotal = getItemPrice(item) * item.quantity;
                const isSelected = selected.has(item.product.id);

                return (
                  <div key={item.product.id} className={`cart-item-v2 ${isSelected ? '' : 'cart-item-v2--dimmed'}`}>
                    <label className="cart-checkbox cart-checkbox--item">
                      <input
                        type="checkbox"
                        checked={isSelected}
                        onChange={() => toggleItem(item.product.id)}
                      />
                    </label>

                    <div className="cart-item-v2__body">
                      <div className="cart-item-v2__name">
                        {/* eslint-disable-next-line @typescript-eslint/no-explicit-any */}
                        {(item.product as any).name ?? (item.product as any).name_ru ?? '—'}
                      </div>

                      <div className="cart-item-v2__price-row">
                        <span className="cart-item-v2__unit-price">{fmt(getItemPrice(item))} сум/уп</span>
                        <span className="cart-item-v2__line-total">{fmt(lineTotal)} сум</span>
                      </div>
                    </div>

                    <div className="cart-item-v2__controls">
                      <div className="stepper">
                        <button
                          className="stepper__btn"
                          onClick={() => updateQuantity(item.product.id, item.quantity - 1)}
                        >−</button>
                        <span className="stepper__count">{item.quantity}</span>
                        <button
                          className="stepper__btn"
                          onClick={() => updateQuantity(item.product.id, item.quantity + 1)}
                        >+</button>
                      </div>
                      <button
                        className="cart-item__delete"
                        onClick={() => removeItem(item.product.id)}
                      >✕</button>
                    </div>
                  </div>
                );
              })}
            </div>
          );
        })}

        <div className="section-heading" style={{ marginTop: 16 }}>Примечание</div>
        <textarea
          value={note}
          onChange={e => setNote(e.target.value)}
          placeholder="Дополнительные пожелания к заказу..."
          rows={4}
          style={{
            width: '100%',
            minHeight: 80,
            maxHeight: 200,
            overflowY: 'auto',
            resize: 'vertical',
            padding: '10px 12px',
            fontSize: 14,
            borderRadius: 8,
            border: '1px solid #E8ECF4',
            backgroundColor: '#F7F9FC',
            color: '#2C3E6B',
            lineHeight: 1.5,
            boxSizing: 'border-box',
            fontFamily: 'inherit',
          }}
        />

        {hasZeroPriceItems && (
          <div style={{
            margin: '0 0 12px',
            padding: '10px 12px',
            backgroundColor: '#FFF8E1',
            border: '1px solid #FFD54F',
            borderRadius: 8,
            display: 'flex',
            alignItems: 'flex-start',
            gap: 8,
            fontSize: 13,
            color: '#795548',
            lineHeight: 1.4,
          }}>
            <span>⚠️</span>
            <span>Некоторые позиции доступны только по запросу — цена будет уточнена менеджером.</span>
          </div>
        )}
      </div>

      {/* Summary bar */}
      <div className="cart-summary-bar">
        <div className="cart-summary-bar__total">
          <span>Итого ({wordForm(selectedCount, 'уп.', 'уп.', 'уп.')})</span>
          <span>{fmt(selectedTotal)} сум</span>
        </div>
        <button
          className="btn-primary"
          disabled={selectedCount === 0}
          onClick={() => navigate('/confirm')}
        >
          Оформить заказ
        </button>
        <button
          className="btn-outline"
          disabled={selectedCount === 0}
          onClick={() => {
            const clientName = user
              ? [user.first_name, user.last_name].filter(Boolean).join(' ')
              : '';
            createReservation(
              selectedItems, note,
              user?.id, user?.username ?? '', clientName,
            );
            navigate('/reservations');
          }}
        >
          Забронировать
        </button>
      </div>
    </div>
  );
}
