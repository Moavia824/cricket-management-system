import { useEffect, useState } from 'react';
import { getTournaments } from '../api/tournamentApi';

const initialState = {
  tournaments: [],
  loading: true,
  error: null,
};

function useTournaments() {
  const [state, setState] = useState(initialState);
  const [requestId, setRequestId] = useState(0);

  useEffect(() => {
    const controller = new AbortController();

    getTournaments({ signal: controller.signal })
      .then((data) => {
        if (!controller.signal.aborted) {
          setState({
            tournaments: data,
            loading: false,
            error: null,
          });
        }
      })
      .catch((error) => {
        if (controller.signal.aborted) return;

        setState({
          tournaments: [],
          loading: false,
          error:
            error.response?.data?.message ||
            'Unable to retrieve tournaments. Please try again.',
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

export default useTournaments;