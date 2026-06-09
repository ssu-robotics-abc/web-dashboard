import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { enrichProduct } from './data/products.js';
import { fetchProducts, startVoiceOrder as requestStartVoiceOrder, submitPurchase, validatePurchase } from './api/kioskApi.js';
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
  const isM0609Route = pathname === '/m0609' || pathname === '/m0609/';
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

  const buildPurchaseItems = useCallback(
    () => state.cart.reduce((acc, item) => {
      const product = getProductById(item.productId);
      if (product) acc[product.name] = (acc[product.name] ?? 0) + item.quantity;
      return acc;
    }, {}),
    [getProductById, state.cart],
  );

  const buildPurchaseRecord = useCallback(
    purchaseId => ({
      purchaseId,
      orderNumber: `A-${purchaseId}`,
      total: cartTotal,
      status: 'pending',
      createdAt: new Date().toISOString(),
      expiresAt: new Date(Date.now() + QR_PAYMENT_TIMEOUT_MS).toISOString(),
      items: state.cart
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
        .filter(Boolean),
    }),
    [cartTotal, getProductById, state.cart],
  );

  const setScreen = screen => {
    setApiError(null);
    setState(current => ({ ...current, screen }));
  };

  const startKioskOrder = () => {
    setVoiceOrderError(null);
    setScreen('welcome');
  };

  const startVoiceOrder = async () => {
    try {
      setIsStartingVoiceOrder(true);
      setVoiceOrderError(null);
      await requestStartVoiceOrder();
      setScreen('welcome');
    } catch (error) {
      setVoiceOrderError(error.message);
    } finally {
      setIsStartingVoiceOrder(false);
    }
  };

  const goBack = () => {
    const previous = {
      type: 'modeSelect',
      welcome: 'modeSelect',
      menu: 'welcome',
      detail: 'menu',
      cart: 'menu',
      payment: 'cart',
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

  const startQrPayment = async () => {
    try {
      setIsSubmittingOrder(true);
      setApiError(null);
      await loadProductsFromApi();
      await validatePurchase({ items: buildPurchaseItems() });

      const pendingPurchaseId = createPendingPurchaseId();
      const purchaseRecord = buildPurchaseRecord(pendingPurchaseId);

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
      }));
    } catch (error) {
      setApiError(error.message);
    } finally {
      setIsSubmittingOrder(false);
    }
  };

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
        ...buildPurchaseRecord(purchaseId),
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
  }, [buildPurchaseItems, buildPurchaseRecord, loadProductsFromApi, state.pendingPurchaseId]);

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
    setApiError(null);
    setState(initialOrder);
  };

  const screenProps = {
    state,
    setScreen,
    goBack,
    cartCount,
    cartTotal,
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
