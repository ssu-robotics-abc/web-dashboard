export default function PaymentOption({ method, active, onSelect }) {
  return (
    <article className={`payment-card ${active ? 'active' : ''}`} onClick={() => onSelect(method.id)}>
      <div className="emoji">{method.icon}</div>
      <div>
        <h3>{method.title}</h3>
        <p className="muted">{method.description}</p>
      </div>
    </article>
  );
}
