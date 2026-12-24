import { useEffect, useState } from 'react';

import { getTournaments } from '../api/tournamentApi';
import { getTeams } from '../api/teamApi';
import { getPlayers } from '../api/playerApi';
import { getMatches } from '../api/matchApi';

const initialState = {
  data: null,
  loading: true,
  error: null,
};

function useAdminDashboard() {
  const [state, setState] = useState(initialState);
  const [requestId, setRequestId] = useState(0);

  useEffect(() => {
    const controller = new AbortController();

    const options = {
      signal: controller.signal,
    };

    Promise.all([
      getTournaments(options),
      getTeams(options),
      getPlayers(options),
      getMatches(options),
    ])
      .then(([tournaments, teams, players, matches]) => {
        if (controller.signal.aborted) return;

        setState({
          data: {
            tournaments,
            teams,
            players,
            matches,
          },
          loading: false,
          error: null,
        });
      })
      .catch((error) => {
        if (controller.signal.aborted) return;

        setState({
          data: null,
          loading: false,
          error:
            error.response?.data?.message ||
            error.message ||
            'Unable to retrieve dashboard data.',
        });

        controller.abort();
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

export default useAdminDashboard;