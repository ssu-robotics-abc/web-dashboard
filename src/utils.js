export const won = value => `${value.toLocaleString('ko-KR')}원`;

export const wonPerGram = value => {
  if (value == null) return 'g당 가격 정보 없음';
  return `${Math.round(value).toLocaleString('ko-KR')}원/g`;
};

export const rating = value => {
  if (value == null) return '별점 없음';
  return value.toFixed(1);
};
