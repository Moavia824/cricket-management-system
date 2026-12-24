import { useEffect, useState } from 'react';

import { getInningsById } from '../api/inningsApi';
import { getMatchById } from '../api/matchApi';
import { getPlayers } from '../api/playerApi';

const initialState = {
  data: null,
  loading: true,
  error: null,
};

function useScorerInnings(matchId, inningsId) {
  const [state, setState] = useState(initialState);

  useEffect(() => {
    const controller = new AbortController();

    const options = {
      signal: controller.signal,
    };

    Promise.all([
      getMatchById(matchId, options),
      getInningsById(inningsId, options),
      getPlayers(options),
    ])
      .then(([match, innings, players]) => {
        if (
          String(innings.match) !== String(matchId)
        ) {
          throw new Error(
            'This innings does not belong to the selected match.'
          );
        }

        if (!controller.signal.aborted) {
          setState({
            data: {
              match,
              innings,
              players,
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
            'Unable to retrieve scoring data.',
        });

        controller.abort();
      });

    return () => controller.abort();
  }, [matchId, inningsId]);

  return state;
}

export default useScorerInnings;