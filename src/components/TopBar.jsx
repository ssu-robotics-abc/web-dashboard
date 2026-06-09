export default function TopBar({ title, onBack }) {
  return (
    <header className="topbar">
      <button className="icon-btn" onClick={onBack} aria-label="뒤로가기">←</button>
      <div className="topbar-title">{title}</div>
      <div className="type-pill">주문</div>
    </header>
  );
}
