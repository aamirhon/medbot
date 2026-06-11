import { useEffect, useState } from 'react';
import { useParams } from 'react-router-dom';
import { ProductRow } from '../components/ProductRow';
import { CartButton } from '../components/CartButton';
import type { Product } from '../types';
import { apiFetch } from '../api';

interface Props {
  cartCount: number;
  cartTotal: number;
  addItem: (p: Product) => void;
  getQuantity: (id: string) => number;
  updateQuantity: (id: string, qty: number) => void;
  setPackSize: (id: string, pack: '50T' | '100T') => void;
  getPackSize: (id: string) => '50T' | '100T' | null;
}

export function ProductList({
  cartCount, cartTotal, addItem, getQuantity, updateQuantity, setPackSize, getPackSize,
}: Props) {
  const { categoryId, subcategory } = useParams<{ categoryId: string; subcategory: string }>();
  const [products, setProducts] = useState<Product[]>([]);
  const [loading, setLoading] = useState(true);
  const [fetchError, setFetchError] = useState<string | null>(null);

  useEffect(() => {
    const cat = decodeURIComponent(categoryId ?? '');
    setLoading(true);
    setFetchError(null);

    console.time('[products] fetch ProductList');
    apiFetch('/products')
      .then(r => {
        if (!r.ok) throw new Error(`HTTP ${r.status}`);
        return r.json();
      })
      .then((data: { products: Product[] }) => {
        const all = data.products ?? [];
        setProducts(all.filter(p => p.category === cat));
      })
      .catch((e: Error) => {
        console.error('[ProductList] fetch failed:', e);
        setFetchError('Не удалось загрузить каталог. Проверьте соединение.');
      })
      .finally(() => {
        console.timeEnd('[products] fetch ProductList');
        setLoading(false);
      });
  }, [categoryId, subcategory]);

  if (loading) return <div className="spinner" />;

  if (fetchError) {
    return (
      <div className="page">
        <div className="error-msg">{fetchError}</div>
      </div>
    );
  }

  if (!products.length) {
    return (
      <div className="page empty-state">
        <div className="empty-state__icon">📦</div>
        <div className="empty-state__title">Каталог пуст</div>
        <p>Товары ещё не добавлены в эту категорию.</p>
      </div>
    );
  }

  return (
    <div className="page">
      {products.map(product => (
        <ProductRow
          key={product.id}
          product={product}
          quantity={getQuantity(product.id)}
          selectedPackSize={getPackSize(product.id)}
          onAdd={() => addItem(product)}
          onIncrement={() => updateQuantity(product.id, getQuantity(product.id) + 1)}
          onDecrement={() => updateQuantity(product.id, getQuantity(product.id) - 1)}
          onPackChange={pack => setPackSize(product.id, pack)}
        />
      ))}
      <CartButton count={cartCount} totalPrice={cartTotal} />
    </div>
  );
}
