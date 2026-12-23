import { useEffect, useState } from 'react';

import {
  getTournamentPointsTable,
} from '../api/tournamentApi';

const initialState = {
  pointsTable: [],
  loading: true,
  error: null,
};

function usePointsTable(tournamentId) {
  const [state, setState] = useState(initialState);
  const [requestId, setRequestId] = useState(0);

  useEffect(() => {
    const controller = new AbortController();

    getTournamentPointsTable(tournamentId, {
      signal: controller.signal,
    })
      .then((data) => {
        if (!controller.signal.aborted) {
          setState({
            pointsTable: data.pointsTable,
            loading: false,
            error: null,
          });
        }
      })
      .catch((error) => {
        if (controller.signal.aborted) return;

        setState({
          pointsTable: [],
          loading: false,
          error:
            error.response?.data?.message ||
            error.message ||
            'Unable to retrieve points table.',
        });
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

export default usePointsTable;