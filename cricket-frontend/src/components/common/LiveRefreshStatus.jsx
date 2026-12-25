import {
  RefreshCw,
  AlertCircle,
} from 'lucide-react';

import './LiveRefreshStatus.css';

function LiveRefreshStatus({
  lastUpdated,
  polling,
  refreshing,
  staleError,
}) {
  if (lastUpdated == null) {
    return null;
  }

  const updatedTime = new Date(
    lastUpdated
  ).toLocaleTimeString('en-IN', {
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
  });

  return (
    <div className="live-refresh-status">
      <div className="live-refresh-information">
        <span
          className={
            `live-refresh-indicator ${
              polling && !staleError
                ? 'live-refresh-indicator--active'
                : ''
            }`
          }
        />

        <span>
          {refreshing
            ? 'Refreshing...'
            : staleError
              ? 'Updates delayed'
              : polling
                ? 'Auto-refresh enabled'
                : 'Auto-refresh stopped'}
        </span>

        <RefreshCw
          size={14}
          aria-hidden="true"
        />

        <span>
          Last updated: {updatedTime}
        </span>
      </div>

      {staleError && (
        <p
          className="live-refresh-warning"
          role="status"
        >
          <AlertCircle
            size={16}
            aria-hidden="true"
          />

          <span>
            {staleError} Showing previously
            retrieved data.
          </span>
        </p>
      )}
    </div>
  );
}

export default LiveRefreshStatus;