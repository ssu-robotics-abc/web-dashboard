import PrimaryButton from './PrimaryButton.jsx';
import { won } from '../utils.js';

export default function CartBar({ cartCount, cartTotal, onOpenCart }) {
  if (cartCount === 0) return null;

  return (
    <aside className="cart-bar">
      <div className="cart-total">
        <span className="muted">{cartCount}개 담김</span>
        <strong>{won(cartTotal)}</strong>
      </div>
      <PrimaryButton onClick={onOpenCart}>장바구니 보기</PrimaryButton>
    </aside>
  );
}
