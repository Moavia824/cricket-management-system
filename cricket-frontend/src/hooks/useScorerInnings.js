import { useEffect, useState } from 'react';

import {
  getInningsById,
  getActiveDeliveryHistory,
} from '../api/inningsApi';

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

    const fetchScoringData = async () => {
      try {
        const [match, innings, players] =
          await Promise.all([
            getMatchById(matchId, options),
            getInningsById(inningsId, options),
            getPlayers(options),
          ]);

        if (
          String(innings.match) !== String(matchId)
        ) {
          throw new Error(
            'This innings does not belong to the selected match.'
          );
        }

        let deliveries = [];

        const requiresBowlerHistory =
          match.status === 'LIVE' &&
          innings.status === 'IN_PROGRESS' &&
          !innings.currentBowler &&
          innings.legalBalls > 0 &&
          innings.legalBalls % 6 === 0 &&
          innings.remainingBalls > 0;

        if (requiresBowlerHistory) {
          deliveries =
            await getActiveDeliveryHistory(
              inningsId,
              options
            );

          const legalDeliveries = deliveries.filter(
            (delivery) => delivery.isLegalDelivery
          );

          if (
            legalDeliveries.length !== innings.legalBalls ||
            legalDeliveries.some(
              (delivery) => !delivery.bowler?._id
            )
          ) {
            throw new Error(
              'Delivery history does not match the innings state. Refresh to continue.'
            );
          }
        }

        if (!controller.signal.aborted) {
          setState({
            data: {
              match,
              innings,
              players,
              deliveries,
            },
            loading: false,
            error: null,
          });
        }
      } catch (error) {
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
      }
    };

    fetchScoringData();

    return () => controller.abort();
  }, [matchId, inningsId]);

  return state;
}

export default useScorerInnings;