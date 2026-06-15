import TopBar from '../components/TopBar.jsx';
import MockQrCode from '../components/MockQrCode.jsx';
import { won } from '../utils.js';

function findProduct(products, item) {
  return products.find(candidate => (
    [candidate.id, candidate.name, candidate.displayName, candidate.barcodeData]
      .filter(Boolean)
      .map(String)
      .includes(String(item?.id))
  ));
}

function FinalPaymentQueue({ job, products }) {
  const items = job?.items ?? [];
  if (items.length === 0) return null;

  return (
    <div className="final-payment-queue-panel">
      <div className="final-payment-queue-head">
        <strong>최종 결제 상품</strong>
        <span>실패 상품은 결제 금액에서 제외됩니다.</span>
      </div>
      <ul className="final-payment-queue" aria-label="최종 결제 상품 처리 결과">
        {items.map(item => {
          const product = findProduct(products, item);
          const isSuccess = item.correct === true;
          const label = isSuccess ? '결제 포함' : '결제 제외';

          return (
            <li className={'final-payment-item ' + (isSuccess ? 'success' : 'failed')} key={item.uuid}>
              <div className="final-payment-thumb-wrap">
                {product?.imageUrl ? (
                  <img className="final-payment-thumb" src={product.imageUrl} alt={product.displayName} />
                ) : (
                  <div className="final-payment-thumb placeholder">{(product?.displayName ?? item.id).slice(0, 1)}</div>
                )}
              </div>
              <div className="final-payment-copy">
                <strong>{product?.displayName ?? item.id}</strong>
                <span>{won(isSuccess ? (product?.price ?? 0) * (item.amount ?? 1) : 0)}</span>
              </div>
              <em>{label}</em>
            </li>
          );
        })}
      </ul>
    </div>
  );
}

export default function QrPaymentScreen({ state, goBack, cartTotal, apiError, isSubmittingOrder, products }) {
  const purchaseUrl = state.pendingPurchaseId
    ? `${window.location.origin}/mock_purchase_qr/${encodeURIComponent(state.pendingPurchaseId)}`
    : '';

  return (
    <section className="screen">
      <TopBar title="QR 결제" orderType={state.orderType} onBack={goBack} />
      <div className="sheet qr-payment-sheet">
        <div className="qr-payment-summary">
          <span className="status-pill">결제 대기</span>
          <h2>{won(cartTotal)}</h2>
        </div>
        <FinalPaymentQueue job={state.robotQueueJob} products={products} />
        {purchaseUrl && (
          <a className="qr-link qr-payment-link" href={purchaseUrl} target="_blank" rel="noreferrer">
            <MockQrCode value={purchaseUrl} label="qr payment code" />
          </a>
        )}
        <p className="lead qr-payment-copy">휴대폰으로 QR을 스캔한 뒤 5분 안에 결제해주세요.</p>
        {isSubmittingOrder && <div className="panel"><h3>결제 확인 중이에요</h3><p className="muted">주문을 전송하고 있어요.</p></div>}
        {apiError && <div className="panel error-panel"><h3>주문 처리에 실패했어요</h3><p>{apiError}</p></div>}
      </div>
    </section>
  );
}
