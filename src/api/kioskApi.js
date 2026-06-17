const LOCAL_API_V1_BASE_URL = import.meta.env.VITE_LOCAL_API_V1_BASE_URL || 'http://127.0.0.1:8000/api/v1';
const PRODUCTION_API_V1_BASE_URL = import.meta.env.VITE_PRODUCTION_API_V1_BASE_URL || 'https://ssu-abc-store-api.ssammwu.info/api/v1';

const DEFAULT_API_V1_BASE_URL = import.meta.env.DEV
  ? LOCAL_API_V1_BASE_URL
  : PRODUCTION_API_V1_BASE_URL;

const API_V1_BASE_URL = import.meta.env.VITE_API_BASE_URL || DEFAULT_API_V1_BASE_URL;
const API_V2_BASE_URL = import.meta.env.VITE_API_V2_BASE_URL || API_V1_BASE_URL.replace(/\/api\/v1\/?$/, '/api/v2');

function joinUrl(baseUrl, path) {
  return `${baseUrl.replace(/\/$/, '')}${path}`;
}

function toWebSocketUrl(httpUrl) {
  return httpUrl.replace(/^https:/, 'wss:').replace(/^http:/, 'ws:');
}

async function request(baseUrl, path, options = {}) {
  const headers = { ...options.headers };
  if (options.body && !headers['Content-Type']) {
    headers['Content-Type'] = 'application/json';
  }

  const response = await fetch(joinUrl(baseUrl, path), {
    ...options,
    headers,
  });

  if (!response.ok) {
    const errorBody = await response.json().catch(() => ({}));
    throw new Error(errorBody.detail ?? `API 요청 실패: ${response.status}`);
  }

  return response.json();
}

export function fetchProducts() {
  return request(API_V2_BASE_URL, '/products');
}

export function updateProductStock(productId, stock) {
  return request(API_V2_BASE_URL, '/products/' + encodeURIComponent(productId) + '/stock', {
    method: 'PATCH',
    body: JSON.stringify({ stock }),
  });
}

export function createProduct(product) {
  return request(API_V2_BASE_URL, '/products', {
    method: 'POST',
    body: JSON.stringify(product),
  });
}

export function fetchCartQueue() {
  return request(API_V1_BASE_URL, '/cart');
}

export function createCartQueueSocket() {
  return new WebSocket(toWebSocketUrl(joinUrl(API_V1_BASE_URL, '/cart/ws')));
}

export function submitCartQueue({ requestId, items }) {
  return request(API_V1_BASE_URL, '/cart', {
    method: 'POST',
    body: JSON.stringify({
      request_id: requestId,
      items,
    }),
  });
}

export function validatePurchase({ items }) {
  return request(API_V1_BASE_URL, '/purchase/validate', {
    method: 'POST',
    body: JSON.stringify({ items }),
  });
}

export function submitPurchase({ customerName, items }) {
  return request(API_V1_BASE_URL, '/purchase', {
    method: 'POST',
    body: JSON.stringify({
      customer_name: customerName,
      items,
    }),
  });
}

export function startVoiceOrder() {
  return request(API_V2_BASE_URL, '/speech/start-stt', {
    method: 'POST',
  });
}
