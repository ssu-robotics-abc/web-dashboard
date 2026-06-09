import TopBar from '../components/TopBar.jsx';
import MockQrCode from '../components/MockQrCode.jsx';
import { won } from '../utils.js';

export default function QrPaymentScreen({ state, goBack, cartTotal, apiError, isSubmittingOrder }) {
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
