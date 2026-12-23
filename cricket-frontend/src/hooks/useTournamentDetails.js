import { useEffect, useState } from 'react';
import { getTournamentDetails } from '../api/tournamentApi';

const initialState = {
  data: null,
  loading: true,
  error: null,
};

function useTournamentDetails(tournamentId) {
  const [state, setState] = useState(initialState);
  const [requestId, setRequestId] = useState(0);

  useEffect(() => {
    const controller = new AbortController();

    getTournamentDetails(tournamentId, {
      signal: controller.signal,
    })
      .then((data) => {
        if (!controller.signal.aborted) {
          setState({
            data,
            loading: false,
            error: null,
          });
        }
      })
      .catch((error) => {
        if (controller.signal.aborted) return;

        setState({
          data: null,
          loading: false,
          error:
            error.response?.data?.message ||
            'Unable to retrieve tournament details.',
        });

        controller.abort();
      });

    return () => controller.abort();
  }, [tournamentId, requestId]);

  const refresh = () => {
    setState(initialState);
    setRequestId((previous) => previous + 1);
  };

  return {
    ...state,
    refresh,
  };
}

export default useTournamentDetails;