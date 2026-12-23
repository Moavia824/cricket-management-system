import { useEffect, useState } from 'react';
import { getMatchScorecard } from '../api/matchApi';

const initialState = {
  scorecard: null,
  loading: true,
  error: null,
};

function useMatchScorecard(matchId) {
  const [state, setState] = useState(initialState);
  const [requestId, setRequestId] = useState(0);

  useEffect(() => {
    const controller = new AbortController();

    getMatchScorecard(matchId, {
      signal: controller.signal,
    })
      .then((data) => {
        if (!controller.signal.aborted) {
          setState({
            scorecard: data,
            loading: false,
            error: null,
          });
        }
      })
      .catch((error) => {
        if (controller.signal.aborted) return;

        setState({
          scorecard: null,
          loading: false,
          error:
            error.response?.data?.message ||
            'Unable to retrieve match scorecard.',
        });
      });

    return () => controller.abort();
  }, [matchId, requestId]);

  const refresh = () => {
    setState(initialState);
    setRequestId((previous) => previous + 1);
  };

  return {
    ...state,
    refresh,
  };
}

export default useMatchScorecard;