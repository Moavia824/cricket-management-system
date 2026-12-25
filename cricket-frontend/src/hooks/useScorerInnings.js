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
          String(match._id) !== String(matchId) ||
          String(innings._id) !== String(inningsId) ||
          String(innings.match) !== String(matchId)
        ) {
          throw new Error(
            'The retrieved scoring data does not match the selected match and innings.'
          );
        }

        const eventIds = new Set();

        const dismissedPlayerIds = new Set();

        const totals = deliveries.reduce(
          (result, delivery) => {
            const validSequence =
              Number.isSafeInteger(
                delivery.sequence
              ) &&
              delivery.sequence >
                result.previousSequence &&
              delivery.sequence <
                innings.nextDeliverySequence;

            const validEventId =
              typeof delivery.clientEventId ===
                'string' &&
              delivery.clientEventId.trim()
                .length > 0 &&
              !eventIds.has(
                delivery.clientEventId
              );

            const validDelivery =
              String(delivery.innings) ===
                String(inningsId) &&
              delivery.isUndone === false &&
              typeof delivery.isLegalDelivery ===
                'boolean' &&
              delivery.legalBallsBefore ===
                result.legalBalls &&
              Boolean(delivery.striker?._id) &&
              Boolean(delivery.nonStriker?._id) &&
              Boolean(delivery.bowler?._id) &&
              validSequence &&
              validEventId;

            if (!validDelivery) {
              result.valid = false;
            }

            eventIds.add(
              delivery.clientEventId
            );

            result.previousSequence =
              delivery.sequence;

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

              const playerId =
                delivery.wicket.playerOut?._id;

              if (
                !playerId ||
                dismissedPlayerIds.has(playerId)
              ) {
                result.valid = false;
              }

              if (playerId) {
                dismissedPlayerIds.add(
                  playerId
                );
              }
            }

            return result;
          },
          {
            runs: 0,
            extras: 0,
            legalBalls: 0,
            wickets: 0,
            previousSequence: 0,
            valid: true,
          }
        );

        const inningsDismissedPlayers =
          innings.dismissedPlayers || [];

        const dismissedPlayersMatch =
          inningsDismissedPlayers.length ===
            dismissedPlayerIds.size &&
          new Set(inningsDismissedPlayers).size ===
            inningsDismissedPlayers.length &&
          inningsDismissedPlayers.every(
            (playerId) =>
              dismissedPlayerIds.has(playerId)
          );

        const historyMatchesInnings =
          totals.runs === innings.totalRuns &&
          totals.extras === innings.extras &&
          totals.legalBalls === innings.legalBalls &&
          totals.wickets === innings.wickets &&
          dismissedPlayersMatch &&
          totals.valid;

        if (!historyMatchesInnings) {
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