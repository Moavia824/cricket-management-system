import './Feedback.css';

function Loader({ message = 'Loading...' }) {
  return (
    <div className="feedback-state" role="status">
      <div className="loader-spinner" aria-hidden="true" />

      <p>{message}</p>
    </div>
  );
}

export default Loader;