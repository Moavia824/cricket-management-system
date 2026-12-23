import { useEffect, useState } from 'react';
import { getMatches } from '../api/matchApi';

const initialState = {
  matches: [],
  loading: true,
  error: null,
};

function useMatches() {
  const [state, setState] = useState(initialState);
  const [requestId, setRequestId] = useState(0);

  useEffect(() => {
    const controller = new AbortController();

    getMatches({ signal: controller.signal })
      .then((data) => {
        if (!controller.signal.aborted) {
          setState({
            matches: data,
            loading: false,
            error: null,
          });
        }
      })
      .catch((error) => {
        if (controller.signal.aborted) return;

        setState({
          matches: [],
          loading: false,
          error:
            error.response?.data?.message ||
            'Unable to retrieve matches. Please try again.',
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

export default useMatches;