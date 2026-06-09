import TopBar from '../components/TopBar.jsx';
import PrimaryButton from '../components/PrimaryButton.jsx';
import { won } from '../utils.js';

export default function CartScreen({ state, goBack, setScreen, cartTotal, getProductById, apiError, changeCartItem }) {
  return (
    <section className="screen">
      <TopBar title="장바구니" orderType={state.orderType} onBack={goBack} />
      <div className="sheet">
        <h2>주문을 확인해주세요</h2>
        <div className="cart-list">
          {state.cart.length === 0 && <p className="lead">아직 담긴 상품이 없어요.</p>}
          {state.cart.map((item, index) => {
            const product = getProductById(item.productId);
            if (!product) return null;
            return (
              <div className="cart-item" key={`${item.productId}-${item.option}`}>
                <div className="cart-thumb-wrap">
                  {product.imageUrl ? (
                    <img className="cart-thumb" src={product.imageUrl} alt={product.displayName} />
                  ) : (
                    <div className="cart-thumb placeholder">{product.displayName.slice(0, 1)}</div>
                  )}
                </div>
                <div className="cart-item-main"><h3>{product.displayName}</h3><p className="muted">{item.option} · {won(product.price)}</p></div>
                <div className="cart-actions">
                  <button className="icon-btn" onClick={() => changeCartItem(index, -1)}>−</button>
                  <strong>{item.quantity}</strong>
                  <button className="icon-btn" onClick={() => changeCartItem(index, 1)}>+</button>
                </div>
              </div>
            );
          })}
        </div>
        {apiError && <div className="cart-error-panel error-panel"><h3>수량을 조정해주세요</h3><p>{apiError}</p></div>}
        <div className="summary-line"><span>총 결제 금액</span><span>{won(cartTotal)}</span></div>
        <PrimaryButton disabled={state.cart.length === 0} onClick={() => setScreen('payment')}>결제하기</PrimaryButton>
      </div>
    </section>
  );
}
