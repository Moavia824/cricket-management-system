import './Card.css';

function Card({ children, className = '', ...props }) {
  return (
    <div
      {...props}
      className={`card ${className}`}
    >
      {children}
    </div>
  );
}

export default Card;