import Card from './Card';

import './StatCard.css';

function StatCard({
  label,
  value,
  highlight = false,
}) {
  return (
    <Card className="stat-card">
      <strong
        className={
          highlight
            ? 'stat-card-value stat-card-value--highlight'
            : 'stat-card-value'
        }
      >
        {value ?? '—'}
      </strong>

      <span className="stat-card-label">
        {label}
      </span>
    </Card>
  );
}

export default StatCard;