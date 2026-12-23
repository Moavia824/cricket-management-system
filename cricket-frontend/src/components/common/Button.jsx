import './Button.css';

function Button({
  children,
  variant = 'primary',
  type = 'button',
  disabled = false,
  className = '',
  ...props
}) {
  return (
    <button
      {...props}
      type={type}
      disabled={disabled}
      className={`btn btn--${variant} ${className}`}
    >
      {children}
    </button>
  );
}

export default Button;