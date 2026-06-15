import TopBar from '../components/TopBar.jsx';
import PrimaryButton from '../components/PrimaryButton.jsx';
import { won } from '../utils.js';

function RobotQueueStatus({ job, products }) {
  if (!job) return null;

  const items = job.items ?? [];
  const completedCount = items.filter(item => item.correct !== null && item.correct !== undefined).length;

  return (
    <div className="robot-processing-panel">
      <div className="robot-processing-head">
        <span className="status-pill">로봇 처리중</span>
        <strong>{completedCount}/{items.length} 완료</strong>
      </div>
      <h3>로봇이 주문을 처리중입니다</h3>
      <ul className="robot-kiosk-item-list">
        {items.map(item => {
          const product = products.find(candidate => (
            [candidate.id, candidate.name, candidate.displayName, candidate.barcodeData]
              .filter(Boolean)
              .map(String)
              .includes(String(item.id))
          ));
          const itemState = item.correct === true ? 'success' : item.correct === false ? 'failed' : 'pending';
          const label = {
            success: '성공',
            failed: '실패',
            pending: '대기',
          }[itemState];

          return (
            <li className={'robot-kiosk-item ' + itemState} key={item.uuid}>
              <div className="robot-kiosk-thumb-wrap">
                {product?.imageUrl ? (
                  <img className="robot-kiosk-thumb" src={product.imageUrl} alt={product.displayName} />
                ) : (
                  <div className="robot-kiosk-thumb placeholder">{(product?.displayName ?? item.id).slice(0, 1)}</div>
                )}
              </div>
              <div className="robot-kiosk-copy">
                <strong>{product?.displayName ?? item.id}</strong>
                <span>{item.amount ?? 1}개</span>
              </div>
              <em>{label}</em>
            </li>
          );
        })}
      </ul>
    </div>
  );
}

export default function PaymentScreen({ state, goBack, cartTotal, apiError, isSubmittingOrder, startQrPayment, products }) {
  const isAwaitingVoiceOrder = Boolean(state.voiceOrderStartedAt && !state.robotQueueJob);
  const isRobotProcessing = Boolean(state.robotQueueJob);

  return (
    <section className="screen">
      <TopBar title="결제" orderType={state.orderType} onBack={goBack} />
      <div className="panel payment-ready-panel">
        <h2>{won(cartTotal)}</h2>
        <p className="lead">
          {isAwaitingVoiceOrder
            ? '음성 주문이 접수되면 로봇 처리 현황이 표시돼요.'
            : isRobotProcessing
              ? '로봇 처리가 끝나면 QR 코드가 표시돼요.'
              : '결제하기를 누르면 로봇이 주문 처리를 시작해요.'}
        </p>
      </div>
      {isAwaitingVoiceOrder && (
        <div className="robot-processing-panel">
          <div className="robot-processing-head">
            <span className="status-pill">음성 주문 대기</span>
            <strong>접수 대기</strong>
          </div>
          <h3>음성 주문을 기다리고 있습니다</h3>
          <p className="muted robot-processing-copy">말한 주문이 접수되면 이 화면에서 로봇 처리 현황을 바로 보여줍니다.</p>
        </div>
      )}
      <RobotQueueStatus job={state.robotQueueJob} products={products} />
      {apiError && <div className="panel error-panel"><h3>주문 처리에 실패했어요</h3><p>{apiError}</p></div>}
      <PrimaryButton disabled={state.cart.length === 0 || isSubmittingOrder || isRobotProcessing || isAwaitingVoiceOrder} onClick={startQrPayment}>
        {isSubmittingOrder ? '작업 접수 중' : isAwaitingVoiceOrder ? '음성 주문 대기중' : isRobotProcessing ? '로봇 처리중' : '결제하기'}
      </PrimaryButton>
    </section>
  );
}
