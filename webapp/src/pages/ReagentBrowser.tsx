import { useEffect, useMemo, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { useTelegramBackButton } from '../hooks/useTelegramBackButton';
import type { Product } from '../types';
import { apiFetch } from '../api';

const ANALYZERS: Record<string, { label: string; category: string }> = {
  'maglumi-x6':   { label: 'SNIBE MAGLUMI X6',          category: 'ИХЛА' },
  'biossays-240': { label: 'SNIBE BIOSSAYS 240 PLUS',    category: 'БИОХИМИЯ' },
  'dh-615':       { label: 'DYMIND DH-615',              category: 'ГЕМАТОЛОГИЯ' },
};

function fmt(n: number) {
  return n.toLocaleString('ru-RU');
}

// Strip " 50 опред" / " 100 опред" pack-size suffix from product name
function baseName(name: string): string {
  return name.replace(/\s+\d+\s+опред\.?$/i, '').trim();
}

interface MergedItem {
  base: string;
  p50: Product | null;  // pack_size != 100
  p100: Product | null; // pack_size == 100
}

function mergeByPackSize(products: Product[]): MergedItem[] {
  const map = new Map<string, { p50: Product | null; p100: Product | null }>();
  for (const p of products) {
    const key = baseName(p.name);
    if (!map.has(key)) map.set(key, { p50: null, p100: null });
    const v = map.get(key)!;
    if (p.pack_size === 100) v.p100 = p;
    else v.p50 = p;
  }
  return Array.from(map.entries()).map(([base, v]) => ({ base, ...v }));
}

interface Props {
  addItem: (p: Product) => void;
  getQuantity: (id: string) => number;
  updateQuantity: (id: string, qty: number) => void;
}

export function ReagentBrowser({ addItem, getQuantity, updateQuantity }: Props) {
  const { analyzerId } = useParams<{ analyzerId: string }>();
  const navigate = useNavigate();
  useTelegramBackButton();

  const analyzer = analyzerId ? ANALYZERS[analyzerId] : null;

  const [products, setProducts] = useState<Product[]>([]);
  const [loading, setLoading] = useState(true);
  const [fetchError, setFetchError] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [openPanels, setOpenPanels] = useState<Set<string>>(new Set());
  // key = `${panelLabel}::${baseName}`, value = selected pack
  const [selectedPacks, setSelectedPacks] = useState<Record<string, '50T' | '100T'>>({});
  const [sheetProduct, setSheetProduct] = useState<Product | null>(null);
  const [sheetLocalQty, setSheetLocalQty] = useState(1);
  const [addedFeedback, setAddedFeedback] = useState(false);

  useEffect(() => {
    if (!analyzer) return;
    setLoading(true);
    setFetchError(null);
    apiFetch('/products')
      .then(r => { if (!r.ok) throw new Error(`HTTP ${r.status}`); return r.json(); })
      .then((data: { products: Product[] }) => {
        // Наши категории: "ИХЛА (Иммунохемилюминесценция)", "Биохимия", ...
        // фронт ждёт "ИХЛА"/"БИОХИМИЯ" — сравниваем по префиксу без регистра
        setProducts((data.products ?? []).filter(p =>
          p.category.toUpperCase().startsWith(analyzer.category)
        ));
      })
      .catch((e: Error) => {
        console.error('[ReagentBrowser] fetch failed:', e);
        setFetchError('Не удалось загрузить каталог. Проверьте соединение.');
      })
      .finally(() => setLoading(false));
  }, [analyzer?.category]);

  useEffect(() => {
    if (sheetProduct) { setSheetLocalQty(1); setAddedFeedback(false); }
  }, [sheetProduct?.id]);

  // Group by panel (note), then merge 50/100 variants within each panel
  const panels = useMemo(() => {
    const order: string[] = [];
    const rawMap = new Map<string, Product[]>();
    for (const p of products) {
      const label = p.note?.trim() ?? '';
      if (!rawMap.has(label)) { order.push(label); rawMap.set(label, []); }
      rawMap.get(label)!.push(p);
    }
    return order.map(label => ({ label, items: mergeByPackSize(rawMap.get(label)!) }));
  }, [products]);

  const searchResults = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return null;
    return products.filter(p =>
      p.name.toLowerCase().includes(q) ||
      p.brand.toLowerCase().includes(q) ||
      p.id.toLowerCase().includes(q)
    );
  }, [products, searchQuery]);

  function togglePanel(label: string) {
    setOpenPanels(prev => {
      const next = new Set(prev);
      if (next.has(label)) next.delete(label); else next.add(label);
      return next;
    });
  }

  function getActivePack(panelLabel: string, item: MergedItem): '50T' | '100T' {
    return selectedPacks[`${panelLabel}::${item.base}`] ?? (item.p50 ? '50T' : '100T');
  }

  function setActivePack(panelLabel: string, item: MergedItem, pack: '50T' | '100T') {
    setSelectedPacks(prev => ({ ...prev, [`${panelLabel}::${item.base}`]: pack }));
  }

  function getActiveProduct(panelLabel: string, item: MergedItem): Product | null {
    const pack = getActivePack(panelLabel, item);
    return pack === '100T' ? (item.p100 ?? item.p50) : (item.p50 ?? item.p100);
  }

  if (!analyzer) {
    return (
      <div className="page empty-state">
        <div className="empty-state__title">Анализатор не найден</div>
        <button className="btn-primary" style={{ marginTop: 16 }} onClick={() => navigate('/')}>
          На главную
        </button>
      </div>
    );
  }

  function handleAddToCart() {
    if (!sheetProduct || sheetLocalQty === 0) return;
    const existing = getQuantity(sheetProduct.id);
    if (existing === 0) {
      addItem(sheetProduct);
      if (sheetLocalQty > 1) updateQuantity(sheetProduct.id, sheetLocalQty);
    } else {
      updateQuantity(sheetProduct.id, existing + sheetLocalQty);
    }
    setAddedFeedback(true);
    setTimeout(() => { setSheetProduct(null); setAddedFeedback(false); }, 700);
  }

  function ReagentRow({ item, panelLabel }: { item: MergedItem; panelLabel: string }) {
    const hasBoth = !!(item.p50 && item.p100);
    const activePack = getActivePack(panelLabel, item);
    const activeProduct = getActiveProduct(panelLabel, item);
    if (!activeProduct) return null;
    const qty = getQuantity(activeProduct.id);
    const inCart = qty > 0;

    return (
      <div
        className={`reagent-item${inCart ? ' reagent-item--in-cart' : ''}`}
        onClick={() => setSheetProduct(activeProduct)}
      >
        <div className="reagent-item__name">{item.base}</div>
        <div className="reagent-item__right" onClick={e => e.stopPropagation()}>
          {hasBoth && (
            <div className="pack-toggle">
              <button
                className={`pack-toggle__btn${activePack === '50T' ? ' pack-toggle__btn--active' : ''}`}
                onClick={() => setActivePack(panelLabel, item, '50T')}
              >50</button>
              <button
                className={`pack-toggle__btn${activePack === '100T' ? ' pack-toggle__btn--active' : ''}`}
                onClick={() => setActivePack(panelLabel, item, '100T')}
              >100</button>
            </div>
          )}
          {inCart && (
            <div className="inline-stepper">
              <button className="inline-stepper__btn" onClick={() => updateQuantity(activeProduct.id, qty - 1)}>−</button>
              <span className="inline-stepper__count">{qty}</span>
              <button className="inline-stepper__btn" onClick={() => updateQuantity(activeProduct.id, qty + 1)}>+</button>
            </div>
          )}
        </div>
      </div>
    );
  }

  const sp = sheetProduct;

  return (
    <div style={{ paddingBottom: 'calc(70px + env(safe-area-inset-bottom))' }}>
      <div className="search-bar-wrap">
        <span className="search-bar-icon">
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
            <circle cx="11" cy="11" r="8" /><path d="M21 21l-4.35-4.35" />
          </svg>
        </span>
        <input
          className="search-bar-input"
          placeholder="Искать реагенты и расходные материалы"
          value={searchQuery}
          onChange={e => setSearchQuery(e.target.value)}
        />
        {searchQuery && (
          <button onClick={() => setSearchQuery('')} style={{ color: 'var(--text-muted)', fontSize: 20, lineHeight: 1 }}>×</button>
        )}
      </div>

      {loading && (
        <div style={{ padding: '0 16px' }}>
          {Array.from({ length: 6 }).map((_, i) => (
            <div key={i} style={{
              height: 44, marginBottom: 8, borderRadius: 8,
              background: 'linear-gradient(90deg, #f0f2f8 25%, #e4e8f4 50%, #f0f2f8 75%)',
              backgroundSize: '200% 100%',
              animation: 'skeleton-shimmer 1.4s infinite',
            }} />
          ))}
        </div>
      )}

      {fetchError && !loading && (
        <div className="error-msg" style={{ margin: '16px' }}>{fetchError}</div>
      )}

      {!loading && !fetchError && products.length === 0 && !searchResults && (
        <div className="empty-state">
          <div className="empty-state__title">Каталог пуст</div>
          <p>Товары ещё не добавлены.</p>
        </div>
      )}

      {/* Search: flat list with full product names */}
      {!loading && searchResults && (
        searchResults.length === 0
          ? <div className="empty-state"><div className="empty-state__title">Ничего не найдено</div></div>
          : searchResults.map(p => (
              <div key={p.id} className="reagent-item" onClick={() => setSheetProduct(p)}>
                <div className="reagent-item__name">{p.name}</div>
                {p.note && <div style={{ fontSize: 12, color: 'var(--text-muted)', marginTop: 2 }}>{p.note}</div>}
              </div>
            ))
      )}

      {/* Panel accordion */}
      {!loading && !searchResults && panels.map(panel => {
        const isOpen = openPanels.has(panel.label);
        const cartCount = panel.items.reduce((s, item) => {
          const prod = getActiveProduct(panel.label, item);
          return s + (prod ? getQuantity(prod.id) : 0);
        }, 0);

        return (
          <div key={panel.label} className="reagent-panel">
            <button className="reagent-panel__header" onClick={() => togglePanel(panel.label)}>
              <span className="reagent-panel__label">{panel.label || 'Прочее'}</span>
              <span className="reagent-panel__meta">
                {cartCount > 0 && <span className="reagent-panel__badge">{cartCount}</span>}
                <span className="reagent-panel__chevron">{isOpen ? '▲' : '▼'}</span>
              </span>
            </button>
            {isOpen && panel.items.map(item => (
              <ReagentRow key={item.base} item={item} panelLabel={panel.label} />
            ))}
          </div>
        );
      })}

      {/* Bottom Sheet */}
      {sp && (
        <>
          <div className="bottom-sheet-overlay" onClick={() => setSheetProduct(null)} />
          <div className="bottom-sheet">
            <div className="bottom-sheet__handle" />
            <button
              style={{ position: 'absolute', top: 16, right: 16, fontSize: 24, color: 'var(--text-muted)', lineHeight: 1 }}
              onClick={() => setSheetProduct(null)}
            >×</button>
            <div className="bottom-sheet__name">{sp.name}</div>
            {sp.brand && <div className="bottom-sheet__desc">{sp.brand}</div>}
            <div className="bottom-sheet__price-block">
              <div className="bottom-sheet__price">
                {sp.price > 0 ? `${fmt(sp.price)} сум` : 'по запросу'}
              </div>
            </div>
            <div className="bottom-sheet__stepper">
              <button className="sheet-stepper__btn" onClick={() => setSheetLocalQty(q => Math.max(1, q - 1))}>−</button>
              <span className="sheet-stepper__count">{sheetLocalQty} шт</span>
              <button className="sheet-stepper__btn" onClick={() => setSheetLocalQty(q => q + 1)}>+</button>
            </div>
            <button
              disabled={sheetLocalQty === 0 || addedFeedback}
              onClick={handleAddToCart}
              style={{
                marginTop: 12, width: '100%',
                background: addedFeedback ? 'var(--success)' : '#2B55C5',
                color: '#fff', border: 'none',
                borderRadius: 'var(--radius-sm)', padding: '15px',
                fontSize: 16, fontWeight: 700,
                cursor: sheetLocalQty === 0 ? 'not-allowed' : 'pointer',
                transition: 'background 0.2s', fontFamily: 'inherit',
              }}
            >
              {addedFeedback ? 'Добавлено!' : 'Добавить в корзину'}
            </button>
          </div>
        </>
      )}
    </div>
  );
}
