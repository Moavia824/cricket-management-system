import { useEffect, useState } from 'react';

import { getPlayerProfile } from '../api/playerApi';

const initialState = {
  data: null,
  loading: true,
  error: null,
};

function usePlayerProfile(playerId) {
  const [state, setState] = useState(initialState);
  const [requestId, setRequestId] = useState(0);

  useEffect(() => {
    const controller = new AbortController();

    getPlayerProfile(playerId, {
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
            'Unable to retrieve player profile.',
        });

        controller.abort();
      });

    return () => controller.abort();
  }, [playerId, requestId]);

  const refresh = () => {
    setState(initialState);
    setRequestId((previous) => previous + 1);
  };

  return {
    ...state,
    refresh,
  };
}

export default usePlayerProfile;