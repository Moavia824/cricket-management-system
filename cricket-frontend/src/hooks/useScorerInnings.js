import { useEffect, useState } from 'react';

import {
  getInningsById,
  getActiveDeliveryHistory,
} from '../api/inningsApi';

import { getMatchById } from '../api/matchApi';
import { getPlayers } from '../api/playerApi';

import {
  getDeliveryExtras,
  getDeliveryRuns,
} from '../utils/deliveryFormatters';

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
        const [
          match,
          innings,
          players,
          deliveries,
        ] = await Promise.all([
          getMatchById(matchId, options),
          getInningsById(inningsId, options),
          getPlayers(options),
          getActiveDeliveryHistory(
            inningsId,
            options
          ),
        ]);

        if (
          String(innings.match) !== String(matchId)
        ) {
          throw new Error(
            'This innings does not belong to the selected match.'
          );
        }

        const totals = deliveries.reduce(
          (result, delivery) => {
            result.runs += getDeliveryRuns(
              delivery
            );

            result.extras += getDeliveryExtras(
              delivery
            );

            if (delivery.isLegalDelivery) {
              result.legalBalls += 1;
            }

            if (delivery.wicket) {
              result.wickets += 1;
            }

            return result;
          },
          {
            runs: 0,
            extras: 0,
            legalBalls: 0,
            wickets: 0,
          }
        );

        const historyMatchesInnings =
          totals.runs === innings.totalRuns &&
          totals.extras === innings.extras &&
          totals.legalBalls === innings.legalBalls &&
          totals.wickets === innings.wickets;

        const validDeliveries = deliveries.every(
          (delivery, index) =>
            delivery.isUndone === false &&
            Boolean(delivery.clientEventId) &&
            Boolean(delivery.bowler?._id) &&
            delivery.sequence <
              innings.nextDeliverySequence &&
            (
              index === 0 ||
              delivery.sequence >
                deliveries[index - 1].sequence
            )
        );

        if (
          !historyMatchesInnings ||
          !validDeliveries
        ) {
          throw new Error(
            'Delivery history does not match the innings state. Refresh to continue.'
          );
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