import TopBar from '../components/TopBar.jsx';
import CategoryTabs from '../components/CategoryTabs.jsx';
import ProductCard from '../components/ProductCard.jsx';
import CartBar from '../components/CartBar.jsx';

export default function MenuScreen({
  state,
  goBack,
  setScreen,
  cartCount,
  cartTotal,
  products,
  isLoadingProducts,
  apiError,
  selectCategory,
  openDetail,
}) {
  const visibleProducts = products.filter(product => product.category === state.selectedCategory);

  return (
    <section className="screen">
      <TopBar title="상품 선택" orderType={state.orderType} onBack={goBack} />
      <div className="panel">
        <h2>무엇을 주문할까요?</h2>
        <p className="lead">상품 정보는 FastAPI 서버에서 받아와요.</p>
      </div>
      <CategoryTabs selectedCategory={state.selectedCategory} onSelect={selectCategory} />
      {isLoadingProducts && <div className="panel"><h3>상품을 불러오는 중이에요</h3><p className="muted">잠시만 기다려주세요.</p></div>}
      {apiError && <div className="panel error-panel"><h3>상품을 불러오지 못했어요</h3><p>{apiError}</p></div>}
      {!isLoadingProducts && !apiError && visibleProducts.length === 0 && (
        <div className="panel"><h3>이 카테고리에 상품이 없어요</h3><p className="muted">다른 카테고리를 선택해주세요.</p></div>
      )}
      <div className="product-grid">
        {visibleProducts.map(product => (
          <ProductCard key={product.id} product={product} onClick={() => openDetail(product.id)} />
        ))}
      </div>
      <CartBar cartCount={cartCount} cartTotal={cartTotal} onOpenCart={() => setScreen('cart')} />
    </section>
  );
}
