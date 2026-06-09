import { won } from '../utils.js';

const formatRating = value => {
  if (value == null) return '별점 없음';
  return value.toFixed(1);
};
const formatWonPerGram = value => {
  if (value == null) return 'g당 가격 정보 없음';
  return `${Math.round(value).toLocaleString('ko-KR')}원/g`;
};

export default function ProductCard({ product, onClick }) {
  const soldout = product.stock <= 0;

  return (
    <article className={`product-card ${soldout ? 'soldout' : ''}`} onClick={onClick} aria-disabled={soldout}>
      <div className="product-photo-wrap">
        {product.imageUrl ? (
          <img className="product-photo" src={product.imageUrl} alt={product.displayName} />
        ) : (
          <div className="product-photo placeholder">{product.displayName.slice(0, 1)}</div>
        )}
      </div>
      <div className="product-copy">
        <h3>{product.displayName}</h3>
        <div className="rating-row" aria-label={`별점 ${formatRating(product.ratingAverage)}점`}>
          <span className="rating-star">★</span>
          <strong>{formatRating(product.ratingAverage)}</strong>
          {product.ratingCount > 0 && <span className="muted">({product.ratingCount})</span>}
        </div>
      </div>
      <div className="product-meta">
        <div>
          <strong className="price">{won(product.price)}</strong>
          <p className="unit-price">{formatWonPerGram(product.pricePerGram)}</p>
        </div>
        <span className="badge">{soldout ? '품절' : `${product.stock}개 남음`}</span>
      </div>
    </article>
  );
}
