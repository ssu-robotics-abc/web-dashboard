import { useState } from 'react';
import { enrichProduct } from '../data/products.js';

const LOCAL_API_V1_BASE_URL = import.meta.env.VITE_LOCAL_API_V1_BASE_URL || 'http://127.0.0.1:8000/api/v1';
const PRODUCTION_API_V1_BASE_URL = import.meta.env.VITE_PRODUCTION_API_V1_BASE_URL || 'https://ssu-abc-store-api.ssammwu.info/api/v1';
const DEFAULT_API_V1_BASE_URL = import.meta.env.DEV ? LOCAL_API_V1_BASE_URL : PRODUCTION_API_V1_BASE_URL;
const API_V1_BASE_URL = import.meta.env.VITE_API_BASE_URL || DEFAULT_API_V1_BASE_URL;
const API_V2_BASE_URL = import.meta.env.VITE_API_V2_BASE_URL || API_V1_BASE_URL.replace(/\/api\/v1\/?$/, '/api/v2');

async function createProduct(product) {
  const response = await fetch(`${API_V2_BASE_URL.replace(/\/$/, '')}/products`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(product),
  });

  if (!response.ok) {
    const errorBody = await response.json().catch(() => ({}));
    throw new Error(errorBody.detail ?? `API 요청 실패: ${response.status}`);
  }

  return response.json();
}

const initialForm = {
  barcode_data: '',
  name: '',
  name_ko: '',
  price: '',
  stock: '20',
  image_url: '',
  weight_grams: '',
  rating_average: '',
  rating_count: '0',
  category: 'snack',
};

function toNullableString(value) {
  const trimmed = value.trim();
  return trimmed ? trimmed : null;
}

function toNullableNumber(value) {
  if (value === '') return null;
  const number = Number(value);
  return Number.isFinite(number) ? number : null;
}

function buildPayload(form) {
  return {
    barcode_data: form.barcode_data.trim(),
    name: form.name.trim(),
    name_ko: toNullableString(form.name_ko),
    price: Number(form.price),
    stock: Number(form.stock),
    image_url: toNullableString(form.image_url),
    weight_grams: toNullableNumber(form.weight_grams),
    rating_average: toNullableNumber(form.rating_average),
    rating_count: Number(form.rating_count || 0),
    category: toNullableString(form.category),
  };
}

function validatePayload(payload) {
  if (!payload.barcode_data) return '바코드를 입력해주세요.';
  if (!payload.name) return '상품 영문/시스템 이름을 입력해주세요.';
  if (!Number.isInteger(payload.price) || payload.price < 0) return '가격은 0 이상의 정수로 입력해주세요.';
  if (!Number.isInteger(payload.stock) || payload.stock < 0) return '재고는 0 이상의 정수로 입력해주세요.';
  if (payload.weight_grams !== null && (!Number.isInteger(payload.weight_grams) || payload.weight_grams <= 0)) return '중량은 1 이상의 정수로 입력해주세요.';
  if (payload.rating_average !== null && (payload.rating_average < 0 || payload.rating_average > 5)) return '평점은 0부터 5 사이로 입력해주세요.';
  if (!Number.isInteger(payload.rating_count) || payload.rating_count < 0) return '리뷰 수는 0 이상의 정수로 입력해주세요.';
  return null;
}

export default function AdminProductCreateScreen() {
  const [form, setForm] = useState(initialForm);
  const [message, setMessage] = useState(null);
  const [createdProduct, setCreatedProduct] = useState(null);
  const [isSaving, setIsSaving] = useState(false);

  const updateField = (field, value) => {
    setMessage(null);
    setForm(current => ({ ...current, [field]: value }));
  };

  const saveProduct = async event => {
    event.preventDefault();
    const payload = buildPayload(form);
    const validationError = validatePayload(payload);
    if (validationError) {
      setMessage({ tone: 'error', text: validationError });
      return;
    }

    try {
      setIsSaving(true);
      setMessage(null);
      const product = enrichProduct(await createProduct(payload));
      setCreatedProduct(product);
      setMessage({ tone: 'success', text: `${product.displayName} 상품을 추가했습니다.` });
      setForm({ ...initialForm, category: form.category, stock: form.stock });
    } catch (error) {
      setMessage({ tone: 'error', text: error.message });
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <main className="admin-shell" aria-live="polite">
      <aside className="admin-sidebar">
        <a className="admin-brand" href="/admin" aria-label="어드민 대시보드 홈">
          <span>toss</span>
          <strong>Kiosk Admin</strong>
        </a>
        <nav className="admin-nav" aria-label="어드민 메뉴">
          <a href="/admin">대시보드</a>
          <a className="active" href="/admin/products/new">상품 추가</a>
          <a href="/m0609">M0609</a>
          <a href="/">키오스크</a>
        </nav>
      </aside>

      <section className="admin-main">
        <header className="admin-header">
          <div>
            <p className="admin-eyebrow">Catalog operations</p>
            <h1>상품 빠른 추가</h1>
          </div>
          <a className="admin-header-link" href="/admin">대시보드로 돌아가기</a>
        </header>

        {message && <div className={'admin-alert admin-form-message ' + message.tone}>{message.text}</div>}

        <section className="admin-product-create-layout">
          <form className="admin-panel admin-product-form" onSubmit={saveProduct}>
            <div className="admin-panel-head">
              <div>
                <h2>상품 정보</h2>
                <p>필수값만 입력해도 바로 등록됩니다.</p>
              </div>
              <button className="admin-stock-save" type="submit" disabled={isSaving}>{isSaving ? '저장 중' : '저장'}</button>
            </div>

            <div className="admin-form-grid">
              <label className="admin-field required">
                <span>바코드</span>
                <input value={form.barcode_data} onChange={event => updateField('barcode_data', event.target.value)} autoFocus />
              </label>
              <label className="admin-field required">
                <span>시스템 이름</span>
                <input value={form.name} onChange={event => updateField('name', event.target.value)} placeholder="coke_250" />
              </label>
              <label className="admin-field">
                <span>표시 이름</span>
                <input value={form.name_ko} onChange={event => updateField('name_ko', event.target.value)} placeholder="콜라 250ml" />
              </label>
              <label className="admin-field required">
                <span>가격</span>
                <input type="number" min="0" step="1" inputMode="numeric" value={form.price} onChange={event => updateField('price', event.target.value)} />
              </label>
              <label className="admin-field required">
                <span>재고</span>
                <input type="number" min="0" step="1" inputMode="numeric" value={form.stock} onChange={event => updateField('stock', event.target.value)} />
              </label>
              <label className="admin-field">
                <span>카테고리</span>
                <select value={form.category} onChange={event => updateField('category', event.target.value)}>
                  <option value="snack">간식</option>
                  <option value="drink">음료</option>
                  <option value="set">추천 세트</option>
                </select>
              </label>
              <label className="admin-field wide">
                <span>이미지 URL</span>
                <input value={form.image_url} onChange={event => updateField('image_url', event.target.value)} placeholder="https://... 또는 /static/..." />
              </label>
              <label className="admin-field">
                <span>중량 g</span>
                <input type="number" min="1" step="1" inputMode="numeric" value={form.weight_grams} onChange={event => updateField('weight_grams', event.target.value)} />
              </label>
              <label className="admin-field">
                <span>평점</span>
                <input type="number" min="0" max="5" step="0.1" inputMode="decimal" value={form.rating_average} onChange={event => updateField('rating_average', event.target.value)} />
              </label>
              <label className="admin-field">
                <span>리뷰 수</span>
                <input type="number" min="0" step="1" inputMode="numeric" value={form.rating_count} onChange={event => updateField('rating_count', event.target.value)} />
              </label>
            </div>
          </form>

          <aside className="admin-panel admin-product-preview">
            <div className="admin-panel-head">
              <div>
                <h2>미리보기</h2>
                <p>저장 전 표시 상태</p>
              </div>
            </div>
            <div className="admin-preview-card">
              <div className="admin-preview-image">
                {form.image_url ? <img src={form.image_url} alt={form.name_ko || form.name || '상품 이미지'} /> : <span>{(form.name_ko || form.name || '?').slice(0, 1)}</span>}
              </div>
              <strong>{form.name_ko || form.name || '상품 이름'}</strong>
              <small>{form.barcode_data || 'barcode'}</small>
              <b>{Number(form.price || 0).toLocaleString('ko-KR')}원</b>
              <em>{form.stock || 0}개</em>
            </div>
            {createdProduct && (
              <div className="admin-created-product">
                <strong>최근 추가</strong>
                <span>{createdProduct.displayName} · {createdProduct.barcodeData}</span>
              </div>
            )}
          </aside>
        </section>
      </section>
    </main>
  );
}
