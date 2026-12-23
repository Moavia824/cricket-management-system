import './Feedback.css';

function EmptyState({
  title = 'No data available',
  message = 'There is nothing to display right now.',
}) {
  return (
    <div className="feedback-state">
      <h3>{title}</h3>
      <p>{message}</p>
    </div>
  );
}

export default EmptyState;
