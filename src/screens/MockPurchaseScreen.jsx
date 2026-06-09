import { useEffect, useMemo, useState } from 'react';
import PrimaryButton from '../components/PrimaryButton.jsx';
import { won } from '../utils.js';

const QR_PAYMENT_TIMEOUT_MS = 5 * 60 * 1000;

function loadPurchase(purchaseId) {
  try {
    const raw = window.localStorage.getItem(`mock_purchase:${purchaseId}`);
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

function getPurchaseExpiresAt(purchase) {
  if (!purchase) return null;
  if (purchase.expiresAt) return new Date(purchase.expiresAt).getTime();
  if (purchase.createdAt) return new Date(purchase.createdAt).getTime() + QR_PAYMENT_TIMEOUT_MS;
  return null;
}

function isPurchaseExpired(purchase) {
  if (purchase?.status !== 'pending') return false;
  const expiresAt = getPurchaseExpiresAt(purchase);
  return expiresAt !== null && expiresAt <= Date.now();
}

function markPurchaseFailed(purchaseId, reason = 'QR 결제 시간이 만료됐습니다.') {
  const failedAt = new Date().toISOString();
  try {
    const purchase = loadPurchase(purchaseId);
    if (!purchase || purchase.status === 'paid' || purchase.status === 'failed') return;
    window.localStorage.setItem(
      `mock_purchase:${purchaseId}`,
      JSON.stringify({ ...purchase, status: 'failed', failedAt, failureReason: reason }),
    );
  } catch {
    // The visual failed state still updates even if browser storage is unavailable.
  }
}

function markPurchasePaid(purchaseId) {
  const paidAt = new Date().toISOString();
  try {
    const purchase = loadPurchase(purchaseId);
    if (isPurchaseExpired(purchase)) {
      markPurchaseFailed(purchaseId);
      return false;
    }
    if (purchase) {
      window.localStorage.setItem(
        `mock_purchase:${purchaseId}`,
        JSON.stringify({ ...purchase, status: 'paid', paidAt }),
      );
    }
    window.localStorage.setItem(`mock_purchase_paid:${purchaseId}`, paidAt);
    return true;
  } catch {
    return true;
  }
}

export default function MockPurchaseScreen({ purchaseId }) {
  const [statusVersion, setStatusVersion] = useState(0);
  const purchase = useMemo(() => loadPurchase(purchaseId), [purchaseId, statusVersion]);
  const isExpired = isPurchaseExpired(purchase);
  const isPaid = purchase?.status === 'paid';
  const isFailed = purchase?.status === 'failed' || isExpired;
  const total = purchase?.total ?? 12800;
  const orderNumber = purchase?.orderNumber ?? `A-${purchaseId}`;
  const items = purchase?.items ?? [
    { name: '키오스크 주문', option: 'QR 결제', quantity: 1, price: total, icon: '🧾' },
  ];

  useEffect(() => {
    if (!purchase || purchase.status !== 'pending') return undefined;

    const expireAt = getPurchaseExpiresAt(purchase);
    if (!expireAt) return undefined;

    const remainingMs = expireAt - Date.now();
    if (remainingMs <= 0) {
      markPurchaseFailed(purchaseId);
      setStatusVersion(version => version + 1);
      return undefined;
    }

    const timer = window.setTimeout(() => {
      markPurchaseFailed(purchaseId);
      setStatusVersion(version => version + 1);
    }, remainingMs);

    return () => window.clearTimeout(timer);
  }, [purchase, purchaseId]);

  const pay = () => {
    if (markPurchasePaid(purchaseId)) {
      setStatusVersion(version => version + 1);
    } else {
      setStatusVersion(version => version + 1);
    }
  };

  return (
    <section className="screen mock-pay-screen">
      <header className="mock-pay-header">
        <div>
          <p className="mock-pay-label">QR 결제</p>
          <h1>카카오페이처럼 결제하기</h1>
        </div>
        <div className="mock-pay-logo">pay</div>
      </header>

      <div className="mock-pay-amount">
        <span>결제할 금액</span>
        <strong>{won(total)}</strong>
      </div>

      <section className="mock-pay-section">
        <div className="summary-line"><span>주문번호</span><span>{orderNumber}</span></div>
        <div className="mock-pay-items">
          {items.map(item => (
            <div className="mock-pay-item" key={`${item.name}-${item.option}`}>
              {item.imageUrl ? (
                <img className="mock-pay-thumb" src={item.imageUrl} alt={item.name} />
              ) : (
                <div className="emoji">{item.icon ?? '🧾'}</div>
              )}
              <div>
                <h3>{item.name}</h3>
                <p className="muted">{item.option} · {item.quantity}개</p>
              </div>
              <strong>{won(item.price * item.quantity)}</strong>
            </div>
          ))}
        </div>
      </section>

      <section className="mock-pay-section">
        <div className="summary-line"><span>결제수단</span><span>머니 23,400원</span></div>
        <div className="summary-line"><span>할인</span><span>0원</span></div>
      </section>

      {isPaid ? (
        <div className="mock-paid-panel">
          <h2>결제가 완료됐어요</h2>
          <p className="lead">키오스크 화면에서 주문번호를 확인해주세요.</p>
        </div>
      ) : isFailed ? (
        <div className="mock-paid-panel mock-failed-panel">
          <h2>결제 시간이 만료됐어요</h2>
          <p className="lead">키오스크에서 QR 결제를 다시 시작해주세요.</p>
        </div>
      ) : (
        <PrimaryButton onClick={pay}>결제하기</PrimaryButton>
      )}
    </section>
  );
}
