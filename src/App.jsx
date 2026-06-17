import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { enrichProduct } from './data/products.js';
import { createCartQueueSocket, fetchProducts, startVoiceOrder as requestStartVoiceOrder, submitCartQueue, submitPurchase, validatePurchase } from './api/kioskApi.js';
import OrderModeScreen from './screens/OrderModeScreen.jsx';
import WelcomeScreen from './screens/WelcomeScreen.jsx';
import MenuScreen from './screens/MenuScreen.jsx';
import ProductDetailScreen from './screens/ProductDetailScreen.jsx';
import CartScreen from './screens/CartScreen.jsx';
import PaymentScreen from './screens/PaymentScreen.jsx';
import QrPaymentScreen from './screens/QrPaymentScreen.jsx';
import CompleteScreen from './screens/CompleteScreen.jsx';
import MockPurchaseScreen from './screens/MockPurchaseScreen.jsx';
import AdminDashboardScreen from './screens/AdminDashboardScreen.jsx';
import AdminProductCreateScreen from './screens/AdminProductCreateScreen.jsx';
import M0609Screen from './screens/M0609Screen.jsx';

const QR_PAYMENT_TIMEOUT_MS = 5 * 60 * 1000;

const initialOrder = {
  screen: 'modeSelect',
  selectedCategory: 'snack',
  selectedProductId: null,
  selectedOption: '기본',
  quantity: 1,
  cart: [],
  paymentMethod: null,
  pendingPurchaseId: null,
  robotQueueJob: null,
  voiceOrderStartedAt: null,
  orderNumber: null,
  purchaseId: null,
};

function getMockPurchaseIdFromPath() {
  const match = window.location.pathname.match(/^\/mock_purchase_qr\/([^/]+)\/?$/);
  return match ? decodeURIComponent(match[1]) : null;
}

function createPendingPurchaseId() {
  return `qr-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
}

function createCartRequestId() {
  if (window.crypto?.randomUUID) return window.crypto.randomUUID();
  return `cart-request-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
}

function createCartItemUuid() {
  if (window.crypto?.randomUUID) return window.crypto.randomUUID();
  return `cart-item-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
}

function isRobotQueueJobCompleted(job) {
  const items = job?.items ?? [];
  return items.length > 0 && items.every(item => item.correct !== null && item.correct !== undefined);
}

function getCartProductQuantity(cart, productId) {
  return cart
    .filter(item => item.productId === productId)
    .reduce((sum, item) => sum + item.quantity, 0);
}

function getMockPurchaseExpiresAt(purchase) {
  if (!purchase) return null;
  if (purchase.expiresAt) return new Date(purchase.expiresAt).getTime();
  if (purchase.createdAt) return new Date(purchase.createdAt).getTime() + QR_PAYMENT_TIMEOUT_MS;
  return null;
}

function markMockPurchaseFailed(purchaseId, reason = 'QR 결제 시간이 만료됐습니다.') {
  const failedAt = new Date().toISOString();
  try {
    const key = `mock_purchase:${purchaseId}`;
    const raw = window.localStorage.getItem(key);
    if (!raw) return;
    const purchase = JSON.parse(raw);
    if (purchase.status === 'paid' || purchase.status === 'failed') return;
    window.localStorage.setItem(
      key,
      JSON.stringify({ ...purchase, status: 'failed', failedAt, failureReason: reason }),
    );
  } catch {
    // The kiosk can still leave the payment screen even if storage update fails.
  }
}

export default function App() {
  const pathname = window.location.pathname;
  const isAdminRoute = pathname === '/admin' || pathname === '/admin/';
  const isAdminProductCreateRoute = pathname === '/admin/products/new' || pathname === '/admin/products/new/';
  const isM0609Route = pathname === '/m0609' || pathname === '/m0609/';
  if (isAdminProductCreateRoute) return <AdminProductCreateScreen />;
  if (isAdminRoute) return <AdminDashboardScreen />;
  if (isM0609Route) return <M0609Screen />;
  return <KioskApp />;
}

function KioskApp() {
  const [state, setState] = useState(initialOrder);
  const [mockPurchaseId] = useState(getMockPurchaseIdFromPath);
  const [products, setProducts] = useState([]);
  const [isLoadingProducts, setIsLoadingProducts] = useState(true);
  const [apiError, setApiError] = useState(null);
  const [isSubmittingOrder, setIsSubmittingOrder] = useState(false);
  const [isStartingVoiceOrder, setIsStartingVoiceOrder] = useState(false);
  const [voiceOrderError, setVoiceOrderError] = useState(null);
  const completingPurchaseRef = useRef(null);
  const submittingOrderRef = useRef(false);
  const startingVoiceOrderRef = useRef(false);
  const openedQrJobIdRef = useRef(null);
  const openQrPaymentForRobotJobRef = useRef(null);
  const cartQueueWatchRef = useRef({ pendingJobId: null, voiceOrderStartedAt: null });

  const loadProductsFromApi = useCallback(async () => {
    const apiProducts = await fetchProducts();
    const enrichedProducts = apiProducts.map(enrichProduct);
    setProducts(enrichedProducts);
    return enrichedProducts;
  }, []);

  useEffect(() => {
    if (mockPurchaseId) return undefined;

    let ignore = false;

    async function loadProducts() {
      try {
        setIsLoadingProducts(true);
        setApiError(null);
        const apiProducts = await fetchProducts();
        if (!ignore) setProducts(apiProducts.map(enrichProduct));
      } catch (error) {
        if (!ignore) setApiError(error.message);
      } finally {
        if (!ignore) setIsLoadingProducts(false);
      }
    }

    loadProducts();
    return () => {
      ignore = true;
    };
  }, [mockPurchaseId]);

  const getProductById = useCallback(
    productId => products.find(product => product.id === productId),
    [products],
  );

  const getProductByQueueItem = useCallback(
    item => products.find(product => (
      [product.id, product.name, product.displayName, product.barcodeData]
        .filter(Boolean)
        .map(String)
        .includes(String(item?.id))
    )),
    [products],
  );

  const cartCount = useMemo(
    () => state.cart.reduce((sum, item) => sum + item.quantity, 0),
    [state.cart],
  );

  const cartTotal = useMemo(
    () => state.cart.reduce((sum, item) => {
      const product = getProductById(item.productId);
      return sum + (product?.price ?? 0) * item.quantity;
    }, 0),
    [getProductById, state.cart],
  );

  const robotQueueTotal = useMemo(
    () => (state.robotQueueJob?.items ?? []).reduce((sum, item) => {
      const product = getProductByQueueItem(item);
      return sum + (product?.price ?? 0) * (item.amount ?? 1);
    }, 0),
    [getProductByQueueItem, state.robotQueueJob],
  );

  const robotQueuePayableTotal = useMemo(
    () => (state.robotQueueJob?.items ?? [])
      .filter(item => item.correct === true)
      .reduce((sum, item) => {
        const product = getProductByQueueItem(item);
        return sum + (product?.price ?? 0) * (item.amount ?? 1);
      }, 0),
    [getProductByQueueItem, state.robotQueueJob],
  );

  const orderTotal = state.robotQueueJob && isRobotQueueJobCompleted(state.robotQueueJob)
    ? robotQueuePayableTotal
    : cartTotal || robotQueueTotal;

  const buildPurchaseItems = useCallback(
    () => {
      if (state.robotQueueJob) {
        return (state.robotQueueJob.items ?? [])
          .filter(item => item.correct === true)
          .reduce((acc, item) => {
            const product = getProductByQueueItem(item);
            const productName = product?.name ?? item.id;
            if (productName) acc[productName] = (acc[productName] ?? 0) + (item.amount ?? 1);
            return acc;
          }, {});
      }

      return state.cart.reduce((acc, item) => {
        const product = getProductById(item.productId);
        if (product) acc[product.name] = (acc[product.name] ?? 0) + item.quantity;
        return acc;
      }, {});
    },
    [getProductById, getProductByQueueItem, state.cart, state.robotQueueJob],
  );

  const buildCartQueueItems = useCallback(
    () => state.cart
      .flatMap(item => {
        const product = getProductById(item.productId);
        if (!product) return [];
        const barcodeId = product.barcodeData ?? product.name;
        return Array.from({ length: item.quantity }, () => ({
          uuid: createCartItemUuid(),
          id: barcodeId,
        }));
      }),
    [getProductById, state.cart],
  );

  const buildPurchaseRecord = useCallback(
    (purchaseId, sourceJob = null) => {
      const sourceItems = sourceJob?.items ?? [];
      const items = sourceItems.length > 0
        ? sourceItems
          .filter(item => item.correct === true)
          .map(item => {
            const product = getProductByQueueItem(item);
            return {
              name: product?.displayName ?? item.id,
              option: '로봇 처리 성공',
              quantity: item.amount ?? 1,
              price: product?.price ?? 0,
              imageUrl: product?.imageUrl,
            };
          })
        : state.cart
          .map(item => {
            const product = getProductById(item.productId);
            if (!product) return null;
            return {
              name: product.displayName,
              option: item.option,
              quantity: item.quantity,
              price: product.price,
              imageUrl: product.imageUrl,
            };
          })
          .filter(Boolean);
      const total = items.reduce((sum, item) => sum + item.price * item.quantity, 0);

      return {
        purchaseId,
        orderNumber: `A-${purchaseId}`,
        total,
        status: 'pending',
        createdAt: new Date().toISOString(),
        expiresAt: new Date(Date.now() + QR_PAYMENT_TIMEOUT_MS).toISOString(),
        items,
      };
    },
    [getProductById, getProductByQueueItem, state.cart],
  );

  const setScreen = screen => {
    setApiError(null);
    setState(current => ({ ...current, screen }));
  };

  const startKioskOrder = () => {
    openedQrJobIdRef.current = null;
    setVoiceOrderError(null);
    setScreen('welcome');
  };

  const startVoiceOrder = async () => {
    if (startingVoiceOrderRef.current) return;
    startingVoiceOrderRef.current = true;

    try {
      openedQrJobIdRef.current = null;
      setIsStartingVoiceOrder(true);
      setVoiceOrderError(null);
      await loadProductsFromApi().catch(() => null);
      await requestStartVoiceOrder();
      setApiError(null);
      setState(current => ({
        ...current,
        screen: 'payment',
        cart: [],
        paymentMethod: null,
        pendingPurchaseId: null,
        robotQueueJob: null,
        voiceOrderStartedAt: new Date().toISOString(),
      }));
    } catch (error) {
      setVoiceOrderError(error.message);
    } finally {
      setIsStartingVoiceOrder(false);
      startingVoiceOrderRef.current = false;
    }
  };

  const goBack = () => {
    const previous = {
      type: 'modeSelect',
      welcome: 'modeSelect',
      menu: 'welcome',
      detail: 'menu',
      cart: 'menu',
      payment: state.voiceOrderStartedAt ? 'modeSelect' : 'cart',
      qrPayment: 'payment',
      complete: 'welcome',
    }[state.screen];
    if (previous) setScreen(previous);
  };

  const selectCategory = selectedCategory => setState(current => ({ ...current, selectedCategory }));

  const openDetail = selectedProductId => {
    const product = getProductById(selectedProductId);
    const cartQuantity = getCartProductQuantity(state.cart, selectedProductId);
    if (!product || product.stock - cartQuantity <= 0) {
      setApiError(product ? '현재 담을 수 있는 재고가 없습니다.' : '상품 정보를 찾을 수 없습니다.');
      return;
    }
    setApiError(null);
    setState(current => ({
      ...current,
      screen: 'detail',
      selectedProductId,
      selectedOption: product.options[0],
      quantity: 1,
    }));
  };

  const selectOption = selectedOption => setState(current => ({ ...current, selectedOption }));

  const changeQuantity = delta => {
    setState(current => {
      const product = getProductById(current.selectedProductId);
      const cartQuantity = getCartProductQuantity(current.cart, current.selectedProductId);
      const maxQuantity = Math.max(1, (product?.stock ?? 1) - cartQuantity);
      return {
        ...current,
        quantity: Math.max(1, Math.min(maxQuantity, current.quantity + delta)),
      };
    });
  };

  const addToCart = async () => {
    try {
      setApiError(null);
      const latestProducts = await loadProductsFromApi();
      const product = latestProducts.find(item => item.id === state.selectedProductId);
      if (!product) {
        setApiError('상품 정보를 찾을 수 없습니다.');
        return;
      }

      const cartQuantity = getCartProductQuantity(state.cart, state.selectedProductId);
      if (cartQuantity + state.quantity > product.stock) {
        setApiError(`현재 ${product.displayName} 재고는 ${product.stock}개입니다. 장바구니 수량을 조정해주세요.`);
        return;
      }

      setState(current => {
        const existingIndex = current.cart.findIndex(
          item => item.productId === current.selectedProductId && item.option === current.selectedOption,
        );
        const cart = [...current.cart];
        if (existingIndex >= 0) {
          cart[existingIndex] = {
            ...cart[existingIndex],
            quantity: cart[existingIndex].quantity + current.quantity,
          };
        } else {
          cart.push({ productId: current.selectedProductId, option: current.selectedOption, quantity: current.quantity });
        }
        return { ...current, cart, screen: 'menu' };
      });
    } catch (error) {
      setApiError(error.message);
    }
  };

  const changeCartItem = (index, delta) => {
    setState(current => {
      const cart = [...current.cart];
      const item = cart[index];
      const product = item ? getProductById(item.productId) : null;
      if (!item) return current;
      if (delta > 0 && product && item.quantity + delta > product.stock) {
        setApiError(`현재 ${product.displayName} 재고는 ${product.stock}개입니다.`);
        return current;
      }
      setApiError(null);
      cart[index] = { ...item, quantity: item.quantity + delta };
      return { ...current, cart: cart.filter(cartItem => cartItem.quantity > 0) };
    });
  };

  const openQrPaymentForRobotJob = useCallback((job) => {
    if (job?.job_id && openedQrJobIdRef.current === job.job_id) return;
    if (job?.job_id) openedQrJobIdRef.current = job.job_id;

    const pendingPurchaseId = createPendingPurchaseId();
    const purchaseRecord = buildPurchaseRecord(pendingPurchaseId, job);

    try {
      window.localStorage.setItem(`mock_purchase:${pendingPurchaseId}`, JSON.stringify(purchaseRecord));
      window.localStorage.removeItem(`mock_purchase_paid:${pendingPurchaseId}`);
    } catch {
      // The QR page still opens, but same-browser payment sync may not work.
    }

    setState(current => ({
      ...current,
      screen: 'qrPayment',
      paymentMethod: 'qr',
      pendingPurchaseId,
      robotQueueJob: job ?? current.robotQueueJob,
    }));
  }, [buildPurchaseRecord]);

  const startQrPayment = async () => {
    if (submittingOrderRef.current || state.robotQueueJob || state.voiceOrderStartedAt || state.cart.length === 0) return;
    submittingOrderRef.current = true;

    try {
      openedQrJobIdRef.current = null;
      setIsSubmittingOrder(true);
      setApiError(null);
      await loadProductsFromApi();
      await validatePurchase({ items: buildPurchaseItems() });

      const requestId = createCartRequestId();
      const response = await submitCartQueue({ requestId, items: buildCartQueueItems() });
      const job = response.job;

      setState(current => ({
        ...current,
        screen: 'payment',
        paymentMethod: null,
        pendingPurchaseId: null,
        robotQueueJob: job,
        voiceOrderStartedAt: null,
      }));

      if (isRobotQueueJobCompleted(job)) openQrPaymentForRobotJob(job);
    } catch (error) {
      setApiError(error.message);
    } finally {
      setIsSubmittingOrder(false);
      submittingOrderRef.current = false;
    }
  };

  useEffect(() => {
    openQrPaymentForRobotJobRef.current = openQrPaymentForRobotJob;
  }, [openQrPaymentForRobotJob]);

  useEffect(() => {
    cartQueueWatchRef.current = {
      pendingJobId: state.robotQueueJob?.job_id ?? null,
      voiceOrderStartedAt: state.voiceOrderStartedAt ?? null,
    };
  }, [state.robotQueueJob?.job_id, state.voiceOrderStartedAt]);

  const shouldWatchCartQueue = state.screen === 'payment' && Boolean(state.robotQueueJob?.job_id || state.voiceOrderStartedAt);

  useEffect(() => {
    if (mockPurchaseId || !shouldWatchCartQueue) return undefined;

    let ignore = false;
    const socket = createCartQueueSocket();
    const heartbeatTimer = window.setInterval(() => {
      if (socket.readyState === WebSocket.OPEN) socket.send('ping');
    }, 15000);

    socket.addEventListener('message', event => {
      if (ignore) return;

      try {
        const payload = JSON.parse(event.data);
        const jobs = Array.isArray(payload.jobs) ? payload.jobs : payload.job ? [payload.job] : [];
        const { pendingJobId, voiceOrderStartedAt } = cartQueueWatchRef.current;
        const nextJob = pendingJobId
          ? jobs.find(job => job.job_id === pendingJobId)
          : jobs
            .filter(job => voiceOrderStartedAt && new Date(job.created_at).getTime() >= new Date(voiceOrderStartedAt).getTime() - 1000)
            .sort((left, right) => new Date(right.created_at).getTime() - new Date(left.created_at).getTime())[0];
        if (!nextJob) return;

        setState(current => ({ ...current, robotQueueJob: nextJob, voiceOrderStartedAt: null }));
        if (isRobotQueueJobCompleted(nextJob)) openQrPaymentForRobotJobRef.current?.(nextJob);
      } catch {
        setApiError('로봇 작업 상태를 해석할 수 없습니다.');
      }
    });

    socket.addEventListener('error', () => {
      if (!ignore) setApiError('로봇 작업 상태 연결에 문제가 있습니다.');
    });

    return () => {
      ignore = true;
      window.clearInterval(heartbeatTimer);
      socket.close();
    };
  }, [mockPurchaseId, shouldWatchCartQueue]);

  const completeOrder = useCallback(async () => {
    const pendingPurchaseId = state.pendingPurchaseId;
    if (!pendingPurchaseId || completingPurchaseRef.current === pendingPurchaseId) return;

    completingPurchaseRef.current = pendingPurchaseId;

    try {
      setIsSubmittingOrder(true);
      setApiError(null);
      const response = await submitPurchase({ customerName: '키오스크 고객', items: buildPurchaseItems() });
      const purchaseId = String(response.order_id);
      const purchaseRecord = {
        ...buildPurchaseRecord(purchaseId, state.robotQueueJob),
        purchaseId,
        orderNumber: `A-${purchaseId}`,
        status: 'paid',
        paidAt: new Date().toISOString(),
        pendingPurchaseId,
      };

      try {
        window.localStorage.setItem(`mock_purchase:${purchaseId}`, JSON.stringify(purchaseRecord));
        window.localStorage.setItem(`mock_purchase:${pendingPurchaseId}`, JSON.stringify(purchaseRecord));
      } catch {
        // The kiosk can complete without storing the receipt preview.
      }

      openedQrJobIdRef.current = null;
      setState(current => ({
        ...current,
        screen: 'complete',
        orderNumber: purchaseRecord.orderNumber,
        purchaseId,
        pendingPurchaseId: null,
      }));
    } catch (error) {
      setApiError(error.message);
      await loadProductsFromApi().catch(() => null);
      completingPurchaseRef.current = null;
    } finally {
      setIsSubmittingOrder(false);
    }
  }, [buildPurchaseItems, buildPurchaseRecord, loadProductsFromApi, state.pendingPurchaseId, state.robotQueueJob]);

  useEffect(() => {
    if (mockPurchaseId || state.screen !== 'qrPayment' || !state.pendingPurchaseId) return undefined;

    const purchaseKey = `mock_purchase:${state.pendingPurchaseId}`;
    const paidKey = `mock_purchase_paid:${state.pendingPurchaseId}`;

    const failExpiredPayment = () => {
      markMockPurchaseFailed(state.pendingPurchaseId);
      completingPurchaseRef.current = null;
      setApiError('QR 결제 시간이 만료됐어요. 다시 결제해주세요.');
      setState(current => ({
        ...current,
        screen: 'payment',
        pendingPurchaseId: null,
        paymentMethod: null,
      }));
    };

    const readPendingPurchase = () => {
      try {
        const raw = window.localStorage.getItem(purchaseKey);
        return raw ? JSON.parse(raw) : null;
      } catch {
        return null;
      }
    };

    const isExpired = purchase => {
      if (purchase?.status !== 'pending') return false;
      const expiresAt = getMockPurchaseExpiresAt(purchase);
      return expiresAt !== null && expiresAt <= Date.now();
    };

    const checkPaymentState = () => {
      const purchase = readPendingPurchase();
      if (isExpired(purchase)) {
        failExpiredPayment();
        return;
      }
      if (window.localStorage.getItem(paidKey)) completeOrder();
    };

    const handlePaidSignal = event => {
      if (event.key === paidKey && event.newValue) checkPaymentState();
    };

    window.addEventListener('storage', handlePaidSignal);
    const pollTimer = window.setInterval(checkPaymentState, 800);
    checkPaymentState();

    return () => {
      window.removeEventListener('storage', handlePaidSignal);
      window.clearInterval(pollTimer);
    };
  }, [completeOrder, mockPurchaseId, state.pendingPurchaseId, state.screen]);

  const resetOrder = () => {
    completingPurchaseRef.current = null;
    openedQrJobIdRef.current = null;
    setApiError(null);
    setState(initialOrder);
  };

  const screenProps = {
    state,
    setScreen,
    goBack,
    cartCount,
    cartTotal: orderTotal,
    products,
    getProductById,
    isLoadingProducts,
    apiError,
    isSubmittingOrder,
  };

  return (
    <main className="kiosk-shell" aria-live="polite">
      {mockPurchaseId && <MockPurchaseScreen purchaseId={mockPurchaseId} />}
      {!mockPurchaseId && state.screen === 'modeSelect' && (
        <OrderModeScreen
          isStartingVoiceOrder={isStartingVoiceOrder}
          voiceOrderError={voiceOrderError}
          startKioskOrder={startKioskOrder}
          startVoiceOrder={startVoiceOrder}
        />
      )}
      {!mockPurchaseId && state.screen === 'welcome' && <WelcomeScreen setScreen={setScreen} />}
      {!mockPurchaseId && state.screen === 'menu' && <MenuScreen {...screenProps} selectCategory={selectCategory} openDetail={openDetail} />}
      {!mockPurchaseId && state.screen === 'detail' && (
        <ProductDetailScreen
          {...screenProps}
          selectOption={selectOption}
          changeQuantity={changeQuantity}
          addToCart={addToCart}
        />
      )}
      {!mockPurchaseId && state.screen === 'cart' && <CartScreen {...screenProps} changeCartItem={changeCartItem} />}
      {!mockPurchaseId && state.screen === 'payment' && (
        <PaymentScreen
          {...screenProps}
          startQrPayment={startQrPayment}
        />
      )}
      {!mockPurchaseId && state.screen === 'qrPayment' && (
        <QrPaymentScreen
          {...screenProps}
          isSubmittingOrder={isSubmittingOrder}
        />
      )}
      {!mockPurchaseId && state.screen === 'complete' && (
        <CompleteScreen orderNumber={state.orderNumber} purchaseId={state.purchaseId} resetOrder={resetOrder} />
      )}
    </main>
  );
}
