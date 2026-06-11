import { useEffect, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { apiFetch } from '../api';

// ВНИМАНИЕ (dead code): страница не подключена в роутах App.tsx.
// Если будете подключать — наш GET /catalog/categories возвращает
// CategoryOut[] ({id,name,parent_id,product_count}), а не Record<string,string[]>.
// TODO: адаптировать parse ниже под наш формат при подключении.

export function CategoryPage() {
  const { categoryId } = useParams<{ categoryId: string }>();
  const navigate = useNavigate();
  const [subcats, setSubcats] = useState<string[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [reagentTab, setReagentTab] = useState<'reagents' | 'consumables'>('reagents');
  const isIhla = categoryId === 'ИХЛА';

  useEffect(() => {
    const cat = decodeURIComponent(categoryId ?? '');
    setLoading(true);
    setError(null);

    apiFetch('/catalog/categories')
      .then(r => {
        if (!r.ok) throw new Error(`HTTP ${r.status}`);
        return r.json();
      })
      .then((data: Record<string, string[]>) => {
        setSubcats(data[cat] ?? []);
      })
      .catch((e: Error) => {
        console.error('catalog/categories fetch failed:', e);
        setError(`Не удалось загрузить список (${e.message}). Проверьте соединение.`);
      })
      .finally(() => setLoading(false));
  }, [categoryId]);

  const displaySubcats = isIhla
    ? subcats.filter(s =>
        reagentTab === 'consumables'
          ? s === 'Расходные материалы'
          : s !== 'Расходные материалы'
      )
    : subcats;

  return (
    <div className="page">
      {isIhla && (
        <div className="tab-toggle">
          <button
            className={`tab-toggle__btn${reagentTab === 'reagents' ? ' tab-toggle__btn--active' : ''}`}
            onClick={() => setReagentTab('reagents')}
          >
            Реагенты
          </button>
          <button
            className={`tab-toggle__btn${reagentTab === 'consumables' ? ' tab-toggle__btn--active' : ''}`}
            onClick={() => setReagentTab('consumables')}
          >
            Расходные материалы
          </button>
        </div>
      )}

      {loading && <div className="spinner" />}

      {error && <div className="error-msg">{error}</div>}

      {!loading && !error && displaySubcats.length === 0 && (
        <div className="empty-state">
          <div className="empty-state__title">Нет подкатегорий</div>
        </div>
      )}

      <ul className="subcat-list">
        {displaySubcats.map(sub => (
          <li
            key={sub}
            className="subcat-item"
            onClick={() =>
              navigate(
                `/category/${encodeURIComponent(categoryId ?? '')}/${encodeURIComponent(sub)}`
              )
            }
          >
            <span>{sub}</span>
            <span className="subcat-item__chevron">›</span>
          </li>
        ))}
      </ul>
    </div>
  );
}
