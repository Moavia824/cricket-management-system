import { useEffect, useState } from 'react';
import { getTeamDetails } from '../api/teamApi';

const initialState = {
  data: null,
  loading: true,
  error: null,
};

function useTeamDetails(teamId) {
  const [state, setState] = useState(initialState);
  const [requestId, setRequestId] = useState(0);

  useEffect(() => {
    const controller = new AbortController();

    getTeamDetails(teamId, {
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
            'Unable to retrieve team details.',
        });

        controller.abort();
      });

    return () => controller.abort();
  }, [teamId, requestId]);

  const refresh = () => {
    setState(initialState);
    setRequestId((previous) => previous + 1);
  };

  return {
    ...state,
    refresh,
  };
}

export default useTeamDetails;