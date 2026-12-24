import { useEffect, useState } from 'react';

import { getPlayers } from '../api/playerApi';
import { getTeams } from '../api/teamApi';

const initialState = {
  players: [],
  teams: [],
  loading: true,
  error: null,
};

function usePlayers() {
  const [state, setState] = useState(initialState);
  const [requestId, setRequestId] = useState(0);

  useEffect(() => {
    const controller = new AbortController();

    const options = {
      signal: controller.signal,
    };

    Promise.all([
      getPlayers(options),
      getTeams(options),
    ])
      .then(([players, teams]) => {
        const teamMap = new Map(
          teams.map((team) => [
            team._id,
            team,
          ])
        );

        const enrichedPlayers = players.map(
          (player) => ({
            ...player,

            team:
              teamMap.get(player.team?._id) ||
              player.team ||
              null,
          })
        );

        if (!controller.signal.aborted) {
          setState({
            players: enrichedPlayers,
            teams,
            loading: false,
            error: null,
          });
        }
      })
      .catch((error) => {
        if (controller.signal.aborted) return;

        setState({
          players: [],
          teams: [],
          loading: false,
          error:
            error.response?.data?.message ||
            'Unable to retrieve players.',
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

export default usePlayers;