# Toss-like Kiosk UI Prototype

토스 키오스크 느낌을 참고한 **React + Vite** UI 렌더링 프로토타입입니다. 실제 토스 로고/브랜드 자산은 사용하지 않고, 밝은 배경, 큰 카드, 파란 CTA, 간결한 모바일형 주문 흐름만 차용했습니다.

## Run

```bash
npm install
npm run dev
```

브라우저에서:

```text
http://localhost:5173
```

## Build

```bash
npm run build
```

## Project structure

```text
src/
├── App.jsx
├── main.jsx
├── data/
│   └── products.js
├── components/
│   ├── CartBar.jsx
│   ├── CategoryTabs.jsx
│   ├── PaymentOption.jsx
│   ├── PrimaryButton.jsx
│   ├── ProductCard.jsx
│   └── TopBar.jsx
├── screens/
│   ├── CartScreen.jsx
│   ├── CompleteScreen.jsx
│   ├── MenuScreen.jsx
│   ├── OrderTypeScreen.jsx
│   ├── PaymentScreen.jsx
│   ├── ProductDetailScreen.jsx
│   └── WelcomeScreen.jsx
├── styles/
│   └── global.css
└── utils.js
```

## Flow

```text
Welcome
 → 상품 카테고리/상품 선택
 → 상품 상세/옵션/수량
 → 장바구니
 → 결제수단 선택
 → 주문 완료
```

## Notes

- `legacy-static-app.js`는 최초 정적 프로토타입 참고용으로만 남겨두었습니다.
- 상품 목록은 FastAPI `GET /api/v1/products`에서 받아오고, 결제 완료 시 `POST /api/v1/purchase`로 주문을 전송합니다. 아이콘/카테고리/옵션은 프론트 UI 메타데이터로 보강합니다.


## API integration

기본 API 서버 주소는 다음 값입니다.

```text
http://localhost:8000/api/v1
```

다른 주소를 쓰려면 `.env` 또는 실행 환경에서 지정합니다.

```bash
VITE_API_BASE_URL=http://localhost:8000/api/v1 npm run dev
```

FastAPI 서버도 함께 실행해야 합니다.

```bash
cd ../FastAPI
uv run uvicorn app.main:app --reload --host 0.0.0.0 --port 8000
```

현재 사용하는 API:

- `GET /api/v1/products` — 상품 목록/가격/재고 로드
- `POST /api/v1/purchase` — 장바구니를 주문으로 제출
