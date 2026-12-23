import { useState } from 'react';

import { getDashboard } from '../../api/dashboardApi';
import Button from '../../components/common/Button';
import Card from '../../components/common/Card';
import StatusBadge from '../../components/common/StatusBadge';
import Loader from '../../components/common/Loader';
import EmptyState from '../../components/common/EmptyState';
import ErrorState from '../../components/common/ErrorState';

function HomePage() {
  const [dashboard, setDashboard] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);

  const testConnection = async () => {
    setLoading(true);
    setError(null);
    setDashboard(null);

    try {
      const data = await getDashboard();
      setDashboard(data);
    } catch (err) {
      const status = err.response?.status;

      if (!err.response || status >= 500) {
        setError('Unable to connect to the server. Please try again.');
      } else {
        setError(
          err.response?.data?.message ||
          'Unable to retrieve dashboard data.'
        );
      }
    } finally {
      setLoading(false);
    }
  };

  return (
    <section className="container" style={{ paddingBlock: '24px' }}>
      <h1>Cricket Management System</h1>

      <br />

      <Button onClick={testConnection} disabled={loading}>
        {loading ? 'Connecting...' : 'Test API Connection'}
      </Button>

      {loading && (
        <Loader message="Fetching dashboard data..." />
      )}

      {error && (
        <ErrorState
          message={error}
          onRetry={testConnection}
        />
      )}

      {dashboard && (
        <>
          <br />

          <StatusBadge status="CONNECTED" />

          {dashboard.liveMatches?.length === 0 && (
            <EmptyState
              title="No live matches"
              message="No cricket matches are currently in progress."
            />
          )}

          <br />

          <Card>
            <pre style={{ overflowX: 'auto' }}>
              {JSON.stringify(dashboard, null, 2)}
            </pre>
          </Card>
        </>
      )}
    </section>
  );
}

export default HomePage;