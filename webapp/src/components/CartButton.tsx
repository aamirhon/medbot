import { useNavigate } from 'react-router-dom';

interface Props {
  count: number;
  totalPrice: number;
}

function fmt(n: number) {
  return n.toLocaleString('ru-RU');
}

export function CartButton({ count, totalPrice }: Props) {
  const navigate = useNavigate();
  if (count === 0) return null;

  return (
    <button className="cart-float" onClick={() => navigate('/cart')}>
      <span>Корзина</span>
      <span className="cart-float__badge">{count}</span>
      <span>{fmt(totalPrice)} сум</span>
    </button>
  );
}
