import { categories } from '../data/products.js';

export default function CategoryTabs({ selectedCategory, onSelect }) {
  return (
    <nav className="category-row" aria-label="상품 카테고리">
      {categories.map(category => (
        <button
          key={category.id}
          className={`chip ${selectedCategory === category.id ? 'active' : ''}`}
          onClick={() => onSelect(category.id)}
        >
          {category.label}
        </button>
      ))}
    </nav>
  );
}
