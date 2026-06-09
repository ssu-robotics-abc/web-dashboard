import PrimaryButton from '../components/PrimaryButton.jsx';

export default function OrderModeScreen({
  isStartingVoiceOrder,
  voiceOrderError,
  startKioskOrder,
  startVoiceOrder,
}) {
  return (
    <section className="screen center-screen">
      <div className="hero-card">
        <div className="brand-pill">● ROBOT STORE</div>
        <h1>주문 방식을<br />선택해주세요</h1>
        <p className="lead">화면을 터치해서 주문하거나 음성으로 상품을 말할 수 있어요.</p>
        <div className="order-mode-actions">
          <PrimaryButton onClick={startVoiceOrder} disabled={isStartingVoiceOrder}>
            {isStartingVoiceOrder ? '음성 주문 준비 중' : '음성 명령으로 주문하기'}
          </PrimaryButton>
          <button className="secondary-btn order-mode-secondary" type="button" onClick={startKioskOrder}>
            키오스크로 주문하기
          </button>
        </div>
        {voiceOrderError && <p className="error-text">{voiceOrderError}</p>}
      </div>
    </section>
  );
}
