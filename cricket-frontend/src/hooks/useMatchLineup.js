import { useEffect, useState } from 'react';

import { getMatchById } from '../api/matchApi';
import { getPlayers } from '../api/playerApi';

const initialState = {
  data: null,
  loading: true,
  error: null,
};

function useMatchLineup(matchId) {
  const [state, setState] = useState(initialState);
  const [requestId, setRequestId] = useState(0);

  useEffect(() => {
    const controller = new AbortController();

    const options = {
      signal: controller.signal,
    };

    Promise.all([
      getMatchById(matchId, options),
      getPlayers(options),
    ])
      .then(([match, players]) => {
        const teamAPlayers = players.filter(
          (player) =>
            player.team?._id === match.teamA?._id &&
            Boolean(match.teamA?._id)
        );

        const teamBPlayers = players.filter(
          (player) =>
            player.team?._id === match.teamB?._id &&
            Boolean(match.teamB?._id)
        );

        if (!controller.signal.aborted) {
          setState({
            data: {
              match,
              teamAPlayers,
              teamBPlayers,
            },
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
            error.message ||
            'Unable to retrieve match lineups.',
        });

        controller.abort();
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

export default useMatchLineup;