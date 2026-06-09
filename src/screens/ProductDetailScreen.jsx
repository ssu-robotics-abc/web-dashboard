import TopBar from '../components/TopBar.jsx';
import PrimaryButton from '../components/PrimaryButton.jsx';
import { won } from '../utils.js';

const formatRating = value => {
  if (value == null) return '별점 없음';
  return value.toFixed(1);
};
const formatWonPerGram = value => {
  if (value == null) return 'g당 가격 정보 없음';
  return `${Math.round(value).toLocaleString('ko-KR')}원/g`;
};

export default function ProductDetailScreen({ state, goBack, getProductById, apiError, selectOption, changeQuantity, addToCart }) {
  const product = getProductById(state.selectedProductId);

  if (!product) {
    return (
      <section className="screen">
        <TopBar title="상품 담기" orderType={state.orderType} onBack={goBack} />
        <div className="panel"><h2>상품 정보를 찾을 수 없어요</h2></div>
      </section>
    );
  }

  return (
    <section className="screen">
      <TopBar title="상품 담기" orderType={state.orderType} onBack={goBack} />
      <div className="sheet detail-layout">
        <div className="detail-photo-wrap">
          {product.imageUrl ? (
            <img className="detail-photo" src={product.imageUrl} alt={product.displayName} />
          ) : (
            <div className="detail-photo placeholder">{product.displayName.slice(0, 1)}</div>
          )}
        </div>
        <div>
          <h2>{product.displayName}</h2>
          <div className="rating-row detail-rating" aria-label={`별점 ${formatRating(product.ratingAverage)}점`}>
            <span className="rating-star">★</span>
            <strong>{formatRating(product.ratingAverage)}</strong>
            {product.ratingCount > 0 && <span className="muted">({product.ratingCount})</span>}
          </div>
          <p className="price detail-price">{won(product.price)}</p>
          <p className="unit-price detail-unit-price">{formatWonPerGram(product.pricePerGram)}</p>
          <div className="option-row">
            {product.options.map(option => (
              <button
                key={option}
                className={`option-btn ${state.selectedOption === option ? 'active' : ''}`}
                onClick={() => selectOption(option)}
              >
                {option}
              </button>
            ))}
          </div>
          <div className="qty-row">
            <button className="icon-btn" onClick={() => changeQuantity(-1)}>−</button>
            <span className="qty-value">{state.quantity}</span>
            <button className="icon-btn" onClick={() => changeQuantity(1)}>+</button>
          </div>
          {apiError && <div className="detail-error-panel error-panel"><h3>담을 수 없어요</h3><p>{apiError}</p></div>}
          <PrimaryButton onClick={addToCart}>{won(product.price * state.quantity)} 담기</PrimaryButton>
        </div>
      </div>
    </section>
  );
}
