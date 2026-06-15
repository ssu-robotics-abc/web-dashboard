export const categories = [
  { id: 'snack', label: '간식' },
  { id: 'drink', label: '음료' },
  { id: 'set', label: '추천 세트' },
];

const fallbackPresentation = {
  category: 'snack',
  options: ['기본'],
};

const DEFAULT_IMAGE_BASE_URL = import.meta.env.VITE_IMAGE_BASE_URL ?? 'https://ssu-abc-store-api.ssammwu.info';

const coalesceString = (...values) => {
  const value = values.find(candidate => typeof candidate === 'string' && candidate.trim());
  return value?.trim();
};

const coalesceNumber = (...values) => {
  const value = values.find(candidate => candidate !== null && candidate !== undefined && candidate !== '');
  const number = Number(value);
  return Number.isFinite(number) ? number : 0;
};

const normalizeImageUrl = (...values) => {
  const imageUrl = coalesceString(...values);
  if (!imageUrl) return undefined;
  if (/^(https?:|data:|blob:)/i.test(imageUrl)) return imageUrl;
  return new URL(imageUrl.startsWith('/') ? imageUrl : `/${imageUrl}`, DEFAULT_IMAGE_BASE_URL).toString();
};

export function enrichProduct(apiProduct) {
  const displayName = coalesceString(
    apiProduct.name_ko,
    apiProduct.displayName,
    apiProduct.display_name,
    apiProduct.name,
    apiProduct.product_name,
    apiProduct.barcode_data,
    '이름 없는 상품',
  );

  return {
    ...apiProduct,
    id: String(apiProduct.id ?? apiProduct.barcode_data ?? displayName),
    name: coalesceString(apiProduct.name, apiProduct.product_name, displayName),
    displayName,
    imageUrl: normalizeImageUrl(
      apiProduct.image_url,
      apiProduct.imageUrl,
      apiProduct.image,
      apiProduct.image_path,
      apiProduct.imagePath,
      apiProduct.thumbnail_url,
      apiProduct.thumbnailUrl,
    ),
    barcodeData: apiProduct.barcode_data ?? apiProduct.barcodeData,
    price: coalesceNumber(apiProduct.price),
    stock: coalesceNumber(apiProduct.stock, apiProduct.remaining_stock),
    pricePerGram: apiProduct.price_per_gram ?? apiProduct.pricePerGram,
    ratingAverage: apiProduct.rating_average ?? apiProduct.ratingAverage,
    ratingCount: coalesceNumber(apiProduct.rating_count, apiProduct.ratingCount),
    category: apiProduct.category ?? fallbackPresentation.category,
    options: fallbackPresentation.options,
  };
}
