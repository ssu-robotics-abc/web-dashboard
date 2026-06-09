const products = [
  { id: 'kancho', category: 'snack', icon: '🍫', name: '칸초', description: '달콤한 초코 스낵', price: 1200, stock: 20, options: ['기본'] },
  { id: 'choco-pie', category: 'snack', icon: '🍪', name: '초코파이', description: '부드러운 국민 간식', price: 900, stock: 30, options: ['기본', '차갑게'] },
  { id: 'pepero', category: 'snack', icon: '🥨', name: '아몬드 빼빼로', description: '고소한 아몬드 토핑', price: 1000, stock: 25, options: ['기본'] },
  { id: 'pepsi', category: 'drink', icon: '🥤', name: '펩시', description: '시원한 탄산음료', price: 500, stock: 50, options: ['차갑게', '얼음컵 추가'] },
  { id: 'pocari', category: 'drink', icon: '💧', name: '포카리스웨트', description: '상쾌한 이온음료', price: 800, stock: 40, options: ['차갑게'] },
  { id: 'soy', category: 'drink', icon: '🥛', name: '두유', description: '든든한 식물성 음료', price: 1400, stock: 0, options: ['기본'] },
  { id: 'robot-set', category: 'set', icon: '🤖', name: '로봇 추천 세트', description: '간식 2개와 음료 1개', price: 2900, stock: 8, options: ['기본', '음료 차갑게'] },
];

const categories = [
  { id: 'snack', label: '간식' },
  { id: 'drink', label: '음료' },
  { id: 'set', label: '추천 세트' },
];

const state = {
  screen: 'welcome',
  orderType: null,
  selectedCategory: 'snack',
  selectedProductId: null,
  selectedOption: '기본',
  quantity: 1,
  cart: [],
  paymentMethod: null,
  orderNumber: null,
};

const app = document.querySelector('#app');
const won = value => `${value.toLocaleString('ko-KR')}원`;
const productById = id => products.find(product => product.id === id);
const cartCount = () => state.cart.reduce((sum, item) => sum + item.quantity, 0);
const cartTotal = () => state.cart.reduce((sum, item) => sum + productById(item.productId).price * item.quantity, 0);

function setScreen(screen) {
  state.screen = screen;
  render();
}

function back() {
  const previous = {
    type: 'welcome',
    menu: 'type',
    detail: 'menu',
    cart: 'menu',
    payment: 'cart',
    complete: 'welcome',
  }[state.screen];
  if (previous) setScreen(previous);
}

function topbar(title) {
  return `
    <header class="topbar">
      <button class="icon-btn" onclick="back()" aria-label="뒤로가기">←</button>
      <div class="topbar-title">${title}</div>
      <div class="type-pill">${state.orderType === 'store' ? '매장' : state.orderType === 'takeout' ? '포장' : '주문'}</div>
    </header>
  `;
}

function renderWelcome() {
  return `
    <section class="screen center-screen">
      <div class="hero-card">
        <div class="brand-pill">● ROBOT STORE</div>
        <h1>쉽고 빠른<br />로봇 매장 주문</h1>
        <p class="lead">원하는 상품을 고르고 결제하면 로봇이 준비해드려요.</p>
        <div style="margin-top: 26px" class="status-pill">영업 중 · 평균 준비 2분</div>
        <button class="primary-btn" onclick="setScreen('type')">주문 시작하기</button>
      </div>
    </section>
  `;
}

function renderType() {
  return `
    <section class="screen center-screen">
      ${topbar('이용 방법 선택')}
      <div class="panel">
        <h2>어떻게 이용하시겠어요?</h2>
        <p class="lead">주문 타입은 결제 전까지 바꿀 수 있어요.</p>
      </div>
      <div class="type-grid">
        <article class="type-card" onclick="chooseType('store')">
          <div class="emoji">🍽️</div>
          <div><h3>매장에서 먹기</h3><p class="muted">좌석에서 바로 즐겨요</p></div>
        </article>
        <article class="type-card" onclick="chooseType('takeout')">
          <div class="emoji">🛍️</div>
          <div><h3>포장하기</h3><p class="muted">빠르게 가져갈게요</p></div>
        </article>
      </div>
    </section>
  `;
}

function chooseType(type) {
  state.orderType = type;
  setScreen('menu');
}

function renderCategories() {
  return `
    <nav class="category-row" aria-label="상품 카테고리">
      ${categories.map(category => `
        <button class="chip ${state.selectedCategory === category.id ? 'active' : ''}" onclick="selectCategory('${category.id}')">
          ${category.label}
        </button>
      `).join('')}
    </nav>
  `;
}

function selectCategory(categoryId) {
  state.selectedCategory = categoryId;
  render();
}

function openDetail(productId) {
  const product = productById(productId);
  if (!product || product.stock <= 0) return;
  state.selectedProductId = productId;
  state.selectedOption = product.options[0];
  state.quantity = 1;
  setScreen('detail');
}

function renderProductCard(product) {
  const soldout = product.stock <= 0;
  return `
    <article class="product-card ${soldout ? 'soldout' : ''}" onclick="openDetail('${product.id}')">
      <div class="product-art">${product.icon}</div>
      <div>
        <h3>${product.name}</h3>
        <p class="muted">${product.description}</p>
      </div>
      <div class="product-meta">
        <strong class="price">${won(product.price)}</strong>
        ${soldout ? '<span class="badge">품절</span>' : `<span class="badge">${product.stock}개 남음</span>`}
      </div>
    </article>
  `;
}

function renderCartBar() {
  if (cartCount() === 0) return '';
  return `
    <aside class="cart-bar">
      <div class="cart-total"><span class="muted">${cartCount()}개 담김</span><strong>${won(cartTotal())}</strong></div>
      <button class="primary-btn" onclick="setScreen('cart')">장바구니 보기</button>
    </aside>
  `;
}

function renderMenu() {
  const list = products.filter(product => product.category === state.selectedCategory);
  return `
    <section class="screen">
      ${topbar('상품 선택')}
      <div class="panel">
        <h2>무엇을 주문할까요?</h2>
        <p class="lead">큰 카드에서 상품을 눌러 장바구니에 담으세요.</p>
      </div>
      ${renderCategories()}
      <div class="product-grid">${list.map(renderProductCard).join('')}</div>
      ${renderCartBar()}
    </section>
  `;
}

function renderDetail() {
  const product = productById(state.selectedProductId);
  return `
    <section class="screen">
      ${topbar('상품 담기')}
      <div class="sheet detail-layout">
        <div class="detail-art">${product.icon}</div>
        <div>
          <h2>${product.name}</h2>
          <p class="lead">${product.description}</p>
          <p style="margin-top: 14px" class="price">${won(product.price)}</p>
          <div class="option-row">
            ${product.options.map(option => `
              <button class="option-btn ${state.selectedOption === option ? 'active' : ''}" onclick="selectOption('${option}')">${option}</button>
            `).join('')}
          </div>
          <div class="qty-row">
            <button class="icon-btn" onclick="changeQuantity(-1)">−</button>
            <span class="qty-value">${state.quantity}</span>
            <button class="icon-btn" onclick="changeQuantity(1)">+</button>
          </div>
          <button class="primary-btn" onclick="addToCart()">${won(product.price * state.quantity)} 담기</button>
        </div>
      </div>
    </section>
  `;
}

function selectOption(option) {
  state.selectedOption = option;
  render();
}

function changeQuantity(delta) {
  const product = productById(state.selectedProductId);
  state.quantity = Math.max(1, Math.min(product.stock, state.quantity + delta));
  render();
}

function addToCart() {
  const existing = state.cart.find(item => item.productId === state.selectedProductId && item.option === state.selectedOption);
  if (existing) existing.quantity += state.quantity;
  else state.cart.push({ productId: state.selectedProductId, option: state.selectedOption, quantity: state.quantity });
  setScreen('menu');
}

function changeCartItem(index, delta) {
  state.cart[index].quantity += delta;
  if (state.cart[index].quantity <= 0) state.cart.splice(index, 1);
  render();
}

function renderCart() {
  return `
    <section class="screen">
      ${topbar('장바구니')}
      <div class="sheet">
        <h2>주문을 확인해주세요</h2>
        <div class="cart-list" style="margin-top: 24px">
          ${state.cart.length === 0 ? '<p class="lead">아직 담긴 상품이 없어요.</p>' : state.cart.map((item, index) => {
            const product = productById(item.productId);
            return `
              <div class="cart-item">
                <div class="emoji">${product.icon}</div>
                <div class="cart-item-main"><h3>${product.name}</h3><p class="muted">${item.option} · ${won(product.price)}</p></div>
                <div class="cart-actions">
                  <button class="icon-btn" onclick="changeCartItem(${index}, -1)">−</button>
                  <strong>${item.quantity}</strong>
                  <button class="icon-btn" onclick="changeCartItem(${index}, 1)">+</button>
                </div>
              </div>
            `;
          }).join('')}
        </div>
        <div class="summary-line"><span>총 결제 금액</span><span>${won(cartTotal())}</span></div>
        <button class="primary-btn" ${state.cart.length === 0 ? 'disabled' : ''} onclick="setScreen('payment')">결제하기</button>
      </div>
    </section>
  `;
}

function renderPayment() {
  const methods = [
    ['card', '💳', '카드 결제', '카드를 단말기에 꽂거나 태그하세요'],
    ['nfc', '📱', 'NFC 결제', '삼성페이, 애플페이로 결제해요'],
    ['qr', '🔳', 'QR/바코드 결제', '토스페이, 카카오페이, 네이버페이'],
  ];
  return `
    <section class="screen">
      ${topbar('결제 수단')}
      <div class="panel"><h2>${won(cartTotal())}</h2><p class="lead">편한 결제 방법을 선택해주세요.</p></div>
      <div class="payment-grid">
        ${methods.map(([id, icon, title, desc]) => `
          <article class="payment-card ${state.paymentMethod === id ? 'active' : ''}" onclick="selectPayment('${id}')">
            <div class="emoji">${icon}</div>
            <div><h3>${title}</h3><p class="muted">${desc}</p></div>
          </article>
        `).join('')}
      </div>
      <button class="primary-btn" ${state.paymentMethod ? '' : 'disabled'} onclick="completeOrder()">결제 완료하기</button>
    </section>
  `;
}

function selectPayment(method) {
  state.paymentMethod = method;
  render();
}

function completeOrder() {
  state.orderNumber = `A-${Math.floor(100 + Math.random() * 900)}`;
  setScreen('complete');
}

function resetOrder() {
  state.screen = 'welcome';
  state.orderType = null;
  state.selectedCategory = 'snack';
  state.selectedProductId = null;
  state.selectedOption = '기본';
  state.quantity = 1;
  state.cart = [];
  state.paymentMethod = null;
  state.orderNumber = null;
  render();
}

function renderComplete() {
  return `
    <section class="screen center-screen">
      <div class="hero-card">
        <div class="brand-pill">결제가 완료됐어요</div>
        <h1>주문번호</h1>
        <div class="complete-number">${state.orderNumber}</div>
        <p class="lead">상품이 준비되면 화면과 알림으로 알려드릴게요.</p>
        <button class="primary-btn" onclick="resetOrder()">처음으로</button>
      </div>
    </section>
  `;
}

function render() {
  const views = {
    welcome: renderWelcome,
    type: renderType,
    menu: renderMenu,
    detail: renderDetail,
    cart: renderCart,
    payment: renderPayment,
    complete: renderComplete,
  };
  app.innerHTML = views[state.screen]();
}

render();
