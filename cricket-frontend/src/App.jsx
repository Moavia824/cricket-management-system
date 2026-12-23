import { useState } from 'react';
import { getDashboard } from './api/dashboardApi';

function App() {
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
      setError(
        err.response?.data?.message ||
        err.message ||
        'Unable to connect to backend'
      );
    } finally {
      setLoading(false);
    }
  };

  return (
    <main style={{ padding: '24px' }}>
      <h1>Cricket Management System</h1>

      <button
        onClick={testConnection}
        disabled={loading}
      >
        {loading ? 'Connecting...' : 'Test API Connection'}
      </button>

      {error && (
        <p style={{ color: 'red' }}>
          {error}
        </p>
      )}

      {dashboard && (
        <>
          <p style={{ color: 'green' }}>
            Backend connected successfully!
          </p>

          <pre>
            {JSON.stringify(dashboard, null, 2)}
          </pre>
        </>
      )}
    </main>
  );
}

export default App;