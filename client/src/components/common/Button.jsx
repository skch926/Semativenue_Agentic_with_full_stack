export default function Button({
  children,
  variant = "primary",
  size = "md",
  className = "",
  icon: Icon,
  loading = false,
  disabled = false,
  ...props
}) {
  return (
    <button
      className={`button button-${variant} button-${size} ${className}`.trim()}
      disabled={disabled || loading}
      {...props}
    >
      {loading ? <span className="button-spinner" aria-hidden="true" /> : Icon ? <Icon size={17} aria-hidden="true" /> : null}
      {children}
    </button>
  );
}
