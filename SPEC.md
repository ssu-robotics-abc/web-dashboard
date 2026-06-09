# Toss-like Kiosk UI Prototype Spec

## Goal
토스 키오스크 제품 페이지에서 보이는 “쉽고 밝은 모바일형 주문 경험”을 참고해, 로봇 매장/키오스크용 주문 UI 렌더링 프로토타입을 만든다.

## Product tone
- **Simple**: 한 화면에 하나의 주요 행동만 강조한다.
- **Friendly**: 큰 여백, 둥근 카드, 부드러운 회색 배경, 선명한 파란 CTA를 사용한다.
- **Fast**: 카테고리 → 상품 → 장바구니 → 결제 흐름을 3~4터치 안에 끝낸다.
- **Kiosk-readable**: 큰 폰트, 큰 터치 영역, 높은 대비를 유지한다.

## Screen flow

```text
Welcome
  → Menu
  → Product Detail
  → Cart
  → Payment
  → Complete
```

## Screens

### 1. Welcome
- 브랜드/매장명
- 한 줄 안내 문구
- `주문 시작하기` CTA
- 운영 상태 배지

### 2. Menu
- 상단 진행/상태 바
- 카테고리 칩
- 상품 카드 그리드
- 하단 장바구니 요약 바
- 품절 상품은 흐리게 표시하고 선택 불가

### 3. Product Detail
- 상품명, 설명, 가격
- 옵션 선택
- 수량 증감
- 장바구니 담기

### 4. Cart
- 담긴 상품 목록
- 수량 조절/삭제
- 총액
- 결제하기 CTA

### 5. Payment
- 카드/NFC/QR 결제 선택지
- 결제 진행 버튼

### 6. Complete
- 주문번호
- 픽업 안내
- 처음으로 돌아가기

## Component model

- `AppShell`: 전체 프레임, 상태, 배경
- `TopBar`: 뒤로가기, 단계명, 주문 타입
- `PrimaryButton`: 주요 CTA
- `CategoryTabs`: 카테고리 선택
- `ProductCard`: 상품 카드
- `CartSummary`: 하단 장바구니 바
- `BottomSheet`: 상품 상세/장바구니성 패널 느낌
- `PaymentOption`: 결제 수단 카드

## State model

```js
{
  screen: 'welcome' | 'menu' | 'detail' | 'cart' | 'payment' | 'complete',
  selectedCategory: 'snack' | 'drink' | 'set',
  selectedProductId: string | null,
  cart: [{ productId, option, quantity }],
  paymentMethod: 'card' | 'nfc' | 'qr' | null,
  orderNumber: string | null
}
```

## Visual tokens

- Primary: `#3182f6`
- Primary dark: `#1b64da`
- Background: `#f5f7fb`
- Surface: `#ffffff`
- Text: `#191f28`
- Muted text: `#6b7684`
- Border: `#e5e8eb`
- Radius: 24px card, 18px control
- Shadow: soft, low opacity

## Non-goals
- 실제 토스 브랜드/로고 복제 금지
- 실제 결제 SDK 연동 제외
- 백엔드 API 연동 제외. 현재는 프론트 렌더링 구조 검증용 mock data 사용

## Next steps
1. 실제 FastAPI `/stock`, `/purchase` API 연결
2. 상품 이미지 에셋 추가
3. 키오스크 해상도별 시각 QA
4. 접근성/고대비 모드 추가


## Implementation

현재 구현은 React + Vite 기반이다.

- 상태 소유: `src/App.jsx`
- 상품 mock data: `src/data/products.js`
- 재사용 UI: `src/components/*`
- 화면 단위 컴포넌트: `src/screens/*`
- 전역 디자인 토큰/CSS: `src/styles/global.css`
- 이전 정적 JS 프로토타입: `legacy-static-app.js`


## API contract

### `GET /api/v1/products`

상품 렌더링의 source of truth이다.

```json
[
  {
    "id": 1,
    "barcode_data": "8801062518210",
    "name": "칸초",
    "price": 1200,
    "stock": 20
  }
]
```

프론트는 위 응답에 UI 전용 메타데이터를 더한다.

- `category`
- `icon`
- `description`
- `options`

### `POST /api/v1/purchase`

결제 완료 CTA에서 호출한다.

```json
{
  "customer_name": "키오스크 고객",
  "items": {
    "칸초": 1,
    "펩시": 2
  }
}
```
