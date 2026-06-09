import TopBar from '../components/TopBar.jsx';
import PrimaryButton from '../components/PrimaryButton.jsx';
import { won } from '../utils.js';

export default function PaymentScreen({ state, goBack, cartTotal, apiError, isSubmittingOrder, startQrPayment }) {
  return (
    <section className="screen">
      <TopBar title="결제" orderType={state.orderType} onBack={goBack} />
      <div className="panel payment-ready-panel">
        <h2>{won(cartTotal)}</h2>
        <p className="lead">결제하기를 누르면 QR 코드가 표시돼요.</p>
      </div>
      {apiError && <div className="panel error-panel"><h3>주문 처리에 실패했어요</h3><p>{apiError}</p></div>}
      <PrimaryButton disabled={state.cart.length === 0 || isSubmittingOrder} onClick={startQrPayment}>{isSubmittingOrder ? '재고 확인 중' : '결제하기'}</PrimaryButton>
    </section>
  );
}
