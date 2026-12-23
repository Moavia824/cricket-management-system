import { useEffect, useState } from 'react';
import { getDashboard } from '../api/dashboardApi';

const initialState = {
  dashboard: null,
  loading: true,
  error: null,
};

function useDashboard() {
  const [state, setState] = useState(initialState);
  const [requestId, setRequestId] = useState(0);

  useEffect(() => {
    const controller = new AbortController();

    getDashboard({ signal: controller.signal })
      .then((data) => {
        if (!controller.signal.aborted) {
          setState({
            dashboard: data,
            loading: false,
            error: null,
          });
        }
      })
      .catch((error) => {
        if (controller.signal.aborted) return;

        const status = error.response?.status;

        const message =
          !error.response || status >= 500
            ? 'Unable to connect to the server. Please try again.'
            : error.response?.data?.message ||
              'Unable to retrieve dashboard data.';

        setState({
          dashboard: null,
          loading: false,
          error: message,
        });
      });

    return () => controller.abort();
  }, [requestId]);

  const refresh = () => {
    setState(initialState);
    setRequestId((previous) => previous + 1);
  };

  return {
    ...state,
    refresh,
  };
}

export default useDashboard;