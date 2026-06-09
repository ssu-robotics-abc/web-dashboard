import PrimaryButton from '../components/PrimaryButton.jsx';

export default function WelcomeScreen({ setScreen }) {
  return (
    <section className="screen center-screen">
      <div className="hero-card">
        <div className="brand-pill">● ROBOT STORE</div>
        <h1>쉽고 빠른<br />로봇 매장 주문</h1>
        <p className="lead">원하는 상품을 고르고 결제하면 로봇이 준비해드려요.</p>
        <div className="status-pill spaced">영업 중 · 평균 준비 2분</div>
        <PrimaryButton onClick={() => setScreen('menu')}>주문 시작하기</PrimaryButton>
      </div>
    </section>
  );
}
