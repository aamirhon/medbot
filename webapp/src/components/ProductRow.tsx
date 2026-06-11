import type { Product } from '../types';

interface Props {
  product: Product;
  quantity: number;
  selectedPackSize: '50T' | '100T' | null;
  onAdd: () => void;
  onIncrement: () => void;
  onDecrement: () => void;
  onPackChange: (pack: '50T' | '100T') => void;
}

function fmt(n: number) {
  return n.toLocaleString('ru-RU');
}

export function ProductRow({
  product,
  quantity,
  onAdd,
  onIncrement,
  onDecrement,
}: Props) {
  const inCart = quantity > 0;
  const disabled = !product.in_stock && product.price === 0;

  return (
    <div className="product-row">
      <div className="product-row__info">
        <div className="product-row__code">{product.name}</div>
        {product.brand && (
          <div className="product-row__name">{product.brand}</div>
        )}
        <span className={`badge badge--${product.in_stock ? 'in_stock' : 'on_request'}`}>
          {product.in_stock ? 'Со склада' : 'По запросу'}
        </span>
        <div className="product-row__price">
          {product.price > 0 ? `${fmt(product.price)} сум` : 'по запросу'}
        </div>
      </div>

      <div style={{ display: 'flex', alignItems: 'center', flexShrink: 0 }}>
        {disabled ? (
          <button className="add-btn add-btn--disabled" disabled>+</button>
        ) : inCart ? (
          <div className="stepper">
            <button className="stepper__btn" onClick={onDecrement}>−</button>
            <span className="stepper__count">{quantity}</span>
            <button className="stepper__btn" onClick={onIncrement}>+</button>
          </div>
        ) : (
          <button className="add-btn" onClick={onAdd}>+</button>
        )}
      </div>
    </div>
  );
}
