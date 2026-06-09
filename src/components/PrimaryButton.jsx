export default function PrimaryButton({ children, className = '', ...props }) {
  return (
    <button className={`primary-btn ${className}`.trim()} {...props}>
      {children}
    </button>
  );
}
