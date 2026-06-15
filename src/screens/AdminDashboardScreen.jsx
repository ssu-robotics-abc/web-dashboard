import { useEffect, useMemo, useState } from 'react';
import { enrichProduct } from '../data/products.js';
import { createCartQueueSocket, fetchCartQueue, fetchProducts, updateProductStock } from '../api/kioskApi.js';
import MockQrCode from '../components/MockQrCode.jsx';

const REFRESH_INTERVAL_MS = 3000;
const LOW_STOCK_THRESHOLD = 5;
const QUEUE_RECONNECT_DELAY_MS = 2500;
const QR_PAYMENT_TIMEOUT_MS = 5 * 60 * 1000;

function formatCurrency(value) {
  return new Intl.NumberFormat('ko-KR', {
    style: 'currency',
    currency: 'KRW',
    maximumFractionDigits: 0,
  }).format(value);
}

function formatTime(value) {
  if (!value) return '-';
  return new Intl.DateTimeFormat('ko-KR', {
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
  }).format(new Date(value));
}

function getMockOrderExpiresAt(order) {
  if (!order) return null;
  if (order.expiresAt) return new Date(order.expiresAt).toISOString();
  if (order.createdAt) return new Date(new Date(order.createdAt).getTime() + QR_PAYMENT_TIMEOUT_MS).toISOString();
  return null;
}

function normalizeMockOrder(order) {
  const expiresAt = getMockOrderExpiresAt(order);
  if (
    order?.status === 'pending'
    && expiresAt
    && new Date(expiresAt).getTime() <= Date.now()
  ) {
    return {
      ...order,
      expiresAt,
      status: 'failed',
      failedAt: order.failedAt ?? expiresAt,
      failureReason: order.failureReason ?? 'QR 결제 시간이 만료됐습니다.',
    };
  }
  return expiresAt && !order.expiresAt ? { ...order, expiresAt } : order;
}

function readMockOrders() {
  const records = new Map();

  for (let index = 0; index < window.localStorage.length; index += 1) {
    const key = window.localStorage.key(index);
    if (!key?.startsWith('mock_purchase:')) continue;

    try {
      const rawOrder = JSON.parse(window.localStorage.getItem(key));
      const order = normalizeMockOrder(rawOrder);
      if (rawOrder.status !== order.status || rawOrder.expiresAt !== order.expiresAt) {
        window.localStorage.setItem(key, JSON.stringify(order));
      }
      const recordKey = order.purchaseId ?? order.pendingPurchaseId ?? key;
      records.set(recordKey, order);
    } catch {
      // Ignore malformed browser-local mock purchase records.
    }
  }

  return [...records.values()].sort((left, right) => {
    const leftTime = new Date(left.paidAt ?? left.failedAt ?? left.createdAt ?? 0).getTime();
    const rightTime = new Date(right.paidAt ?? right.failedAt ?? right.createdAt ?? 0).getTime();
    return rightTime - leftTime;
  });
}

function sortQueueJobs(jobs) {
  return [...jobs].sort((left, right) => new Date(right.created_at).getTime() - new Date(left.created_at).getTime());
}

function mergeQueueJob(jobs, nextJob) {
  const mergedJobs = new Map(jobs.map(job => [job.job_id, job]));
  mergedJobs.set(nextJob.job_id, nextJob);
  return sortQueueJobs([...mergedJobs.values()]);
}

function getQueueConnectionLabel(status) {
  return {
    connected: 'WebSocket 연결됨',
    connecting: 'WebSocket 연결 중',
    disconnected: 'WebSocket 재연결 대기',
  }[status] ?? 'WebSocket 상태 확인 중';
}

function StatCard({ label, value, note, tone = 'neutral' }) {
  return (
    <article className={`admin-stat admin-stat-${tone}`}>
      <span>{label}</span>
      <strong>{value}</strong>
      <small>{note}</small>
    </article>
  );
}

function StockBar({ product, maxStock, stockValue, isDirty, isSaving, onChange, onStep, onSave }) {
  const parsedStock = Number(stockValue);
  const previewStock = Number.isFinite(parsedStock) && parsedStock >= 0 ? parsedStock : product.stock;
  const stockRatio = maxStock > 0 ? Math.max(4, Math.round((previewStock / maxStock) * 100)) : 4;
  const stockTone = previewStock <= 0 ? 'danger' : previewStock <= LOW_STOCK_THRESHOLD ? 'warning' : 'success';
  const canSave = stockValue !== '' && isDirty && Number.isInteger(parsedStock) && parsedStock >= 0 && !isSaving;

  return (
    <li className="admin-stock-row admin-stock-edit-row">
      <div className="admin-stock-product">
        <strong>{product.displayName}</strong>
        <span>{product.barcodeData}</span>
      </div>
      <div className="admin-stock-meter" aria-label={product.displayName + ' 재고 ' + previewStock + '개'}>
        <i className={'admin-stock-fill ' + stockTone} style={{ width: stockRatio + '%' }} />
      </div>
      <div className="admin-stock-controls" aria-label={product.displayName + ' 재고 조정'}>
        <button type="button" className="admin-stock-step" onClick={() => onStep(product.id, -1)} disabled={isSaving || previewStock <= 0}>-</button>
        <label className="admin-stock-input-label">
          <span>재고</span>
          <input
            type="number"
            min="0"
            step="1"
            inputMode="numeric"
            value={stockValue}
            onChange={event => onChange(product.id, event.target.value)}
            disabled={isSaving}
          />
        </label>
        <button type="button" className="admin-stock-step" onClick={() => onStep(product.id, 1)} disabled={isSaving}>+</button>
        <button type="button" className="admin-stock-save" onClick={() => onSave(product)} disabled={!canSave}>
          {isSaving ? '저장 중' : isDirty ? '저장' : '완료'}
        </button>
      </div>
    </li>
  );
}

function QueueJobRow({ job, productLookup }) {
  const items = job.items ?? [];
  const isCompleted = items.length > 0 && items.every(item => item.correct !== null && item.correct !== undefined);
  const statusLabel = isCompleted ? '처리 완료' : '처리중';

  return (
    <li className={'admin-queue-row robot-queue-row ' + (isCompleted ? 'completed' : 'processing')}>
      <div className="robot-queue-head">
        <div className="admin-order-main">
          <strong>{job.job_id}</strong>
          <span>{isCompleted ? '모든 품목 처리가 끝났습니다.' : '로봇이 주문을 처리중입니다.'}</span>
        </div>
        <div className="admin-order-meta">
          <b>{job.total_item_count ?? 0}개</b>
          <small>{formatTime(job.created_at)}</small>
        </div>
        <em>{statusLabel}</em>
      </div>

      <ul className="robot-item-list" aria-label={job.job_id + ' 로봇 처리 품목'}>
        {items.map(item => {
          const product = productLookup.get(String(item.id));
          const itemState = item.correct === true ? 'success' : item.correct === false ? 'failed' : 'pending';
          const itemStateLabel = {
            success: '성공',
            failed: '실패',
            pending: '대기',
          }[itemState];

          return (
            <li className={'robot-item ' + itemState} key={item.uuid}>
              <div className="robot-item-thumb-wrap">
                {product?.imageUrl ? (
                  <img className="robot-item-thumb" src={product.imageUrl} alt={product.displayName} />
                ) : (
                  <div className="robot-item-thumb placeholder">{(product?.displayName ?? item.id).slice(0, 1)}</div>
                )}
              </div>
              <div className="robot-item-copy">
                <strong>{product?.displayName ?? item.id}</strong>
                <span>{item.amount ?? 1}개 · {item.uuid}</span>
              </div>
              <em>{itemStateLabel}</em>
            </li>
          );
        })}
        {items.length === 0 && <li className="admin-empty">작업 품목 없음</li>}
      </ul>

      {isCompleted && (
        <div className="robot-payment-qr">
          <div>
            <strong>결제 QR</strong>
            <span>작업 확인이 끝났습니다.</span>
          </div>
          <MockQrCode value={`cart:${job.job_id}`} label={job.job_id + ' payment qr code'} />
        </div>
      )}
    </li>
  );
}

function OrderRow({ order }) {
  const items = order.items ?? [];
  const status = {
    paid: '결제완료',
    failed: '실패',
    pending: '대기',
  }[order.status] ?? '대기';

  return (
    <li className="admin-order-row">
      <div className="admin-order-main">
        <strong>{order.orderNumber ?? `A-${order.purchaseId ?? '-'}`}</strong>
        <span>{items.map(item => `${item.name} ${item.quantity}개`).join(', ') || '주문 품목 없음'}</span>
      </div>
      <div className="admin-order-meta">
        <b>{formatCurrency(order.total ?? 0)}</b>
        <small>{formatTime(order.paidAt ?? order.failedAt ?? order.createdAt)}</small>
      </div>
      <em className={order.status === 'paid' ? 'paid' : order.status === 'failed' ? 'failed' : 'pending'}>{status}</em>
    </li>
  );
}

function AdminDashboardScreen() {
  const [products, setProducts] = useState([]);
  const [orders, setOrders] = useState(readMockOrders);
  const [cartQueueJobs, setCartQueueJobs] = useState([]);
  const [queueConnectionStatus, setQueueConnectionStatus] = useState('connecting');
  const [lastUpdatedAt, setLastUpdatedAt] = useState(null);
  const [apiError, setApiError] = useState(null);
  const [queueError, setQueueError] = useState(null);
  const [isRefreshing, setIsRefreshing] = useState(true);
  const [stockDrafts, setStockDrafts] = useState({});
  const [stockSavingIds, setStockSavingIds] = useState({});
  const [stockMessage, setStockMessage] = useState(null);

  useEffect(() => {
    let ignore = false;

    async function refreshDashboard() {
      try {
        setIsRefreshing(true);
        const apiProducts = await fetchProducts();
        if (ignore) return;
        setProducts(apiProducts.map(enrichProduct));
        setOrders(readMockOrders());
        setLastUpdatedAt(new Date());
        setApiError(null);
      } catch (error) {
        if (!ignore) setApiError(error.message);
      } finally {
        if (!ignore) setIsRefreshing(false);
      }
    }

    refreshDashboard();
    const refreshTimer = window.setInterval(refreshDashboard, REFRESH_INTERVAL_MS);
    const syncLocalOrders = () => setOrders(readMockOrders());

    window.addEventListener('storage', syncLocalOrders);

    return () => {
      ignore = true;
      window.clearInterval(refreshTimer);
      window.removeEventListener('storage', syncLocalOrders);
    };
  }, []);

  useEffect(() => {
    let ignore = false;
    let socket = null;
    let reconnectTimer = null;
    let heartbeatTimer = null;

    async function loadInitialQueue() {
      try {
        const response = await fetchCartQueue();
        if (!ignore) setCartQueueJobs(sortQueueJobs(response.jobs ?? []));
      } catch (error) {
        if (!ignore) setQueueError(error.message);
      }
    }

    function connectQueueSocket() {
      if (ignore) return;
      setQueueConnectionStatus('connecting');
      socket = createCartQueueSocket();

      socket.addEventListener('open', () => {
        if (ignore) return;
        setQueueConnectionStatus('connected');
        setQueueError(null);
        window.clearInterval(heartbeatTimer);
        heartbeatTimer = window.setInterval(() => {
          if (socket?.readyState === WebSocket.OPEN) socket.send('ping');
        }, 15000);
      });

      socket.addEventListener('message', event => {
        if (ignore) return;

        try {
          const payload = JSON.parse(event.data);
          if (Array.isArray(payload.jobs)) {
            setCartQueueJobs(sortQueueJobs(payload.jobs));
          } else if (payload.job) {
            setCartQueueJobs(currentJobs => mergeQueueJob(currentJobs, payload.job));
          }
          setLastUpdatedAt(new Date());
        } catch {
          setQueueError('작업 큐 이벤트를 해석할 수 없습니다.');
        }
      });

      socket.addEventListener('error', () => {
        if (!ignore) setQueueError('작업 큐 WebSocket 연결에 문제가 있습니다.');
      });

      socket.addEventListener('close', () => {
        window.clearInterval(heartbeatTimer);
        heartbeatTimer = null;
        if (ignore) return;
        setQueueConnectionStatus('disconnected');
        reconnectTimer = window.setTimeout(connectQueueSocket, QUEUE_RECONNECT_DELAY_MS);
      });
    }

    loadInitialQueue();
    connectQueueSocket();

    return () => {
      ignore = true;
      window.clearTimeout(reconnectTimer);
      window.clearInterval(heartbeatTimer);
      if (socket) socket.close();
    };
  }, []);

  const changeStockDraft = (productId, nextValue) => {
    if (!/^\d*$/.test(nextValue)) return;
    setStockMessage(null);
    setStockDrafts(current => ({ ...current, [productId]: nextValue }));
  };

  const stepStockDraft = (productId, delta) => {
    const product = products.find(item => item.id === productId);
    if (!product) return;

    setStockMessage(null);
    setStockDrafts(current => {
      const currentValue = current[productId] ?? String(product.stock);
      const nextStock = Math.max(0, (Number(currentValue) || 0) + delta);
      return { ...current, [productId]: String(nextStock) };
    });
  };

  const saveStock = async product => {
    const draftValue = stockDrafts[product.id] ?? String(product.stock);
    const nextStock = Number(draftValue);
    if (draftValue === '' || !Number.isInteger(nextStock) || nextStock < 0) {
      setStockMessage({ tone: 'error', text: '재고는 0 이상의 정수로 입력해주세요.' });
      return;
    }

    try {
      setStockSavingIds(current => ({ ...current, [product.id]: true }));
      setStockMessage(null);
      const updatedProduct = enrichProduct(await updateProductStock(product.id, nextStock));
      setProducts(currentProducts => currentProducts.map(item => (item.id === updatedProduct.id ? updatedProduct : item)));
      setStockDrafts(current => {
        const nextDrafts = { ...current };
        delete nextDrafts[product.id];
        return nextDrafts;
      });
      setLastUpdatedAt(new Date());
      setStockMessage({ tone: 'success', text: updatedProduct.displayName + ' 재고를 ' + updatedProduct.stock + '개로 저장했습니다.' });
    } catch (error) {
      setStockMessage({ tone: 'error', text: error.message });
    } finally {
      setStockSavingIds(current => {
        const nextSavingIds = { ...current };
        delete nextSavingIds[product.id];
        return nextSavingIds;
      });
    }
  };

  const productLookup = useMemo(() => {
    const lookup = new Map();
    products.forEach(product => {
      [product.id, product.barcodeData, product.name, product.displayName]
        .filter(Boolean)
        .forEach(key => lookup.set(String(key), product));
    });
    return lookup;
  }, [products]);

  const dashboardStats = useMemo(() => {
    const inventoryValue = products.reduce((sum, product) => sum + product.price * product.stock, 0);
    const paidOrders = orders.filter(order => order.status === 'paid');
    const paidRevenue = paidOrders.reduce((sum, order) => sum + (order.total ?? 0), 0);
    const lowStockCount = products.filter(product => product.stock <= LOW_STOCK_THRESHOLD).length;
    const totalStock = products.reduce((sum, product) => sum + product.stock, 0);

    return {
      inventoryValue,
      lowStockCount,
      paidOrderCount: paidOrders.length,
      paidRevenue,
      totalStock,
    };
  }, [orders, products]);

  const lowStockProducts = useMemo(
    () => [...products]
      .filter(product => product.stock <= LOW_STOCK_THRESHOLD)
      .sort((left, right) => left.stock - right.stock)
      .slice(0, 6),
    [products],
  );

  const maxStock = useMemo(
    () => Math.max(1, ...products.map(product => product.stock)),
    [products],
  );

  const isQueueConnected = queueConnectionStatus === 'connected';

  return (
    <main className="admin-shell" aria-live="polite">
      <aside className="admin-sidebar">
        <a className="admin-brand" href="/admin" aria-label="어드민 대시보드 홈">
          <span>toss</span>
          <strong>Kiosk Admin</strong>
        </a>
        <nav className="admin-nav" aria-label="어드민 메뉴">
          <a className="active" href="/admin">대시보드</a>
          <a href="/admin/products/new">상품 추가</a>
          <a href="/m0609">M0609</a>
          <a href="/">키오스크</a>
        </nav>
      </aside>

      <section className="admin-main">
        <header className="admin-header">
          <div>
            <p className="admin-eyebrow">Kiosk operations</p>
            <h1>대시보드</h1>
          </div>
          <div className="admin-live-status">
            <span className={!isQueueConnected ? 'error' : 'live'} />
            <div>
              <strong>{isQueueConnected ? '작업 큐 연결됨' : '작업 큐 재연결 중'}</strong>
              <small>{`${getQueueConnectionLabel(queueConnectionStatus)} · 상품 ${apiError ? 'API 실패' : isRefreshing ? '업데이트 중' : formatTime(lastUpdatedAt)}`}</small>
            </div>
          </div>
        </header>

        {apiError && <div className="admin-alert">상품 API: {apiError}</div>}
        {queueError && <div className="admin-alert">작업 큐: {queueError}</div>}
        {stockMessage && <div className={'admin-alert admin-stock-message ' + stockMessage.tone}>재고: {stockMessage.text}</div>}

        <section className="admin-stats-grid" aria-label="핵심 지표">
          <StatCard label="작업 큐" value={`${cartQueueJobs.length}건`} note={getQueueConnectionLabel(queueConnectionStatus)} tone={isQueueConnected ? 'success' : 'warning'} />
          <StatCard label="결제 완료 주문" value={`${dashboardStats.paidOrderCount}건`} note={formatCurrency(dashboardStats.paidRevenue)} tone="success" />
          <StatCard label="총 재고 수량" value={`${dashboardStats.totalStock}개`} note={`재고 가치 ${formatCurrency(dashboardStats.inventoryValue)}`} />
          <StatCard label="재고 부족 상품" value={`${dashboardStats.lowStockCount}개`} note={`${LOW_STOCK_THRESHOLD}개 이하 기준`} tone={dashboardStats.lowStockCount > 0 ? 'warning' : 'success'} />
        </section>

        <section className="admin-content-grid">
          <article className="admin-panel admin-queue-panel">
            <div className="admin-panel-head">
              <div>
                <h2>작업 큐</h2>
                <p>/api/v1/cart 실시간 접수</p>
              </div>
              <span>{cartQueueJobs.length}건</span>
            </div>
            <ul className="admin-order-list">
              {cartQueueJobs.slice(0, 7).map(job => (
                <QueueJobRow key={job.job_id} job={job} productLookup={productLookup} />
              ))}
              {cartQueueJobs.length === 0 && <li className="admin-empty">아직 접수된 작업이 없습니다.</li>}
            </ul>
          </article>

          <article className="admin-panel admin-orders-panel">
            <div className="admin-panel-head">
              <div>
                <h2>최근 주문</h2>
                <p>QR 목업 결제 기록 기준</p>
              </div>
              <span>{orders.length}건</span>
            </div>
            <ul className="admin-order-list">
              {orders.slice(0, 7).map(order => (
                <OrderRow key={order.purchaseId ?? order.pendingPurchaseId ?? order.orderNumber} order={order} />
              ))}
              {orders.length === 0 && <li className="admin-empty">아직 표시할 주문이 없습니다.</li>}
            </ul>
          </article>

          <article className="admin-panel">
            <div className="admin-panel-head">
              <div>
                <h2>재고 모니터</h2>
                <p>입력 후 저장하면 즉시 DB에 반영</p>
              </div>
              <span>{products.length} SKU</span>
            </div>
            <ul className="admin-stock-list">
              {[...products]
                .sort((left, right) => left.stock - right.stock)
                .slice(0, 8)
                .map(product => (
                  <StockBar
                    key={product.id}
                    product={product}
                    maxStock={maxStock}
                    stockValue={stockDrafts[product.id] ?? String(product.stock)}
                    isDirty={stockDrafts[product.id] !== undefined && Number(stockDrafts[product.id]) !== product.stock}
                    isSaving={Boolean(stockSavingIds[product.id])}
                    onChange={changeStockDraft}
                    onStep={stepStockDraft}
                    onSave={saveStock}
                  />
                ))}
              {products.length === 0 && <li className="admin-empty">상품 데이터를 불러오는 중입니다.</li>}
            </ul>
          </article>

          <article className="admin-panel">
            <div className="admin-panel-head">
              <div>
                <h2>재고 알림</h2>
                <p>우선 보충 대상</p>
              </div>
              <span>{lowStockProducts.length}개</span>
            </div>
            <div className="admin-alert-list">
              {lowStockProducts.map(product => (
                <div className="admin-alert-item" key={product.id}>
                  <strong>{product.displayName}</strong>
                  <span>{product.stock <= 0 ? '품절' : `${product.stock}개 남음`}</span>
                </div>
              ))}
              {lowStockProducts.length === 0 && <div className="admin-empty">현재 재고 부족 상품이 없습니다.</div>}
            </div>
          </article>
        </section>
      </section>
    </main>
  );
}

export { AdminDashboardScreen };
export default AdminDashboardScreen;
