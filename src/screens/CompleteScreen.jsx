import PrimaryButton from '../components/PrimaryButton.jsx';
import MockQrCode from '../components/MockQrCode.jsx';

export default function CompleteScreen({ orderNumber, purchaseId, resetOrder }) {
  const purchaseUrl = purchaseId ? `${window.location.origin}/mock_purchase_qr/${encodeURIComponent(purchaseId)}` : '';

  return (
    <section className="screen center-screen">
      <div className="hero-card complete-layout">
        <div className="complete-main">
          <div className="brand-pill">결제가 완료됐어요</div>
          <h1>주문번호</h1>
          <div className="complete-number">{orderNumber}</div>
          <p className="lead">상품이 준비되면 화면과 알림으로 알려드릴게요.</p>
          <PrimaryButton onClick={resetOrder}>처음으로</PrimaryButton>
        </div>
        {purchaseId && (
          <aside className="qr-panel" aria-label="QR 구매 페이지">
            <div className="status-pill">QR 구매 영수증</div>
            <a className="qr-link" href={purchaseUrl} target="_blank" rel="noreferrer">
              <MockQrCode value={purchaseUrl} label="mock purchase qr code" />
            </a>
            <p className="qr-copy">휴대폰 카메라로 QR을 열어 결제 내역을 확인해요.</p>
            <p className="qr-url">{purchaseUrl}</p>
          </aside>
        )}
      </div>
    </section>
  );
}
