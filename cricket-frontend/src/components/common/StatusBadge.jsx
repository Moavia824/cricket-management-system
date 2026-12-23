import './Feedback.css';

const statusConfig = {
  LIVE: { label: 'Live', variant: 'live' },
  UPCOMING: { label: 'Upcoming', variant: 'info' },
  SCHEDULED: { label: 'Scheduled', variant: 'info' },
  COMPLETED: { label: 'Completed', variant: 'success' },
  ABANDONED: { label: 'Abandoned', variant: 'warning' },
  CANCELLED: { label: 'Cancelled', variant: 'neutral' },
  IN_PROGRESS: { label: 'In Progress', variant: 'live' },
  CONNECTED: { label: 'Connected', variant: 'success' },
};

function StatusBadge({ status }) {
  const config = statusConfig[status] || {
    label: 'Unknown',
    variant: 'neutral',
  };

  return (
    <span className={`status-badge status-badge--${config.variant}`}>
      {config.label}
    </span>
  );
}

export default StatusBadge;