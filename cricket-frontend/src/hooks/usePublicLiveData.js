import { useEffect, useState } from 'react';

import { getDashboard } from '../api/dashboardApi';

import {
  getMatches,
  getMatchScorecard,
} from '../api/matchApi';

import {
  getTournamentDetails,
} from '../api/tournamentApi';

const RETRY_INTERVAL = 15000;

const initialState = {
  data: null,
  loading: true,
  refreshing: false,
  error: null,
  staleError: null,
  lastUpdated: null,
  polling: false,
  refreshVersion: 0,
};

// Stable request functions

const fetchDashboard = (_, options) =>
  getDashboard(options);

const fetchMatches = (_, options) =>
  getMatches(options);

// Polling intervals

const getDashboardInterval = (data) =>
  data.liveMatches.length > 0
    ? 10000
    : 30000;

const getMatchesInterval = (data) =>
  data.some((match) => match.status === 'LIVE')
    ? 15000
    : 30000;

const getScorecardInterval = (data) => {
  switch (data.match.status) {
    case 'LIVE':
      return 5000;

    case 'SCHEDULED':
      return 15000;

    default:
      return null;
  }
};

const getTournamentInterval = (data) => {
  if (data.tournament.status === 'COMPLETED') {
    return null;
  }

  return data.matches.some(
    (match) => match.status === 'LIVE'
  )
    ? 20000
    : 30000;
};

function usePollingResource(
  fetchData,
  getInterval,
  resourceId = null
) {
  const [state, setState] = useState(
    initialState
  );

  const [requestId, setRequestId] = useState(0);

  useEffect(() => {
    const controller = new AbortController();

    let timer = null;
    let disposed = false;
    let inFlight = false;
    let stopped = false;

    let nextInterval = RETRY_INTERVAL;

    const clearTimer = () => {
      if (timer !== null) {
        window.clearTimeout(timer);
        timer = null;
      }
    };

    const scheduleNextRequest = () => {
      clearTimer();

      if (
        disposed ||
        stopped ||
        document.hidden ||
        nextInterval === null
      ) {
        return;
      }

      timer = window.setTimeout(
        load,
        nextInterval
      );
    };

    async function load() {
      if (
        disposed ||
        inFlight ||
        stopped
      ) {
        return;
      }

      clearTimer();

      inFlight = true;

      try {
        const data = await fetchData(
          resourceId,
          {
            signal: controller.signal,
          }
        );

        if (disposed) return;

        nextInterval = getInterval(data);

        stopped = nextInterval === null;

        setState({
          data,
          loading: false,
          refreshing: false,
          error: null,
          staleError: null,
          lastUpdated: Date.now(),
          polling: !stopped,
          refreshVersion: requestId,
        });
      } catch (error) {
        if (
          disposed ||
          controller.signal.aborted
        ) {
          return;
        }

        const status =
          error.response?.status;

        const unavailable =
          status === 404 ||
          status === 410;

        const message =
          error.response?.data?.message ||
          (
            !error.response
              ? 'Unable to connect to the server.'
              : 'Unable to retrieve updated data.'
          );

        stopped = unavailable;

        nextInterval = unavailable
          ? null
          : RETRY_INTERVAL;

        setState((previous) => {
          const hasPreviousData =
            previous.data !== null &&
            !unavailable;

          return {
            ...previous,
            data: hasPreviousData
              ? previous.data
              : null,

            loading: false,
            refreshing: false,

            error: hasPreviousData
              ? null
              : message,

            staleError: hasPreviousData
              ? message
              : null,

            polling: !stopped,
          };
        });
      } finally {
        inFlight = false;

        scheduleNextRequest();
      }
    }

    const handleVisibilityChange = () => {
      if (document.hidden) {
        clearTimer();

        return;
      }

      load();
    };

    document.addEventListener(
      'visibilitychange',
      handleVisibilityChange
    );

    load();

    return () => {
      disposed = true;

      clearTimer();

      controller.abort();

      document.removeEventListener(
        'visibilitychange',
        handleVisibilityChange
      );
    };
  }, [
    fetchData,
    getInterval,
    resourceId,
    requestId,
  ]);

  const refresh = () => {
    setState((previous) => ({
      ...previous,
      loading: previous.data === null,
      refreshing: true,
      error: null,
    }));

    setRequestId(
      (previous) => previous + 1
    );
  };

  return {
    ...state,
    refresh,
  };
}

export function usePublicDashboard() {
  const state = usePollingResource(
    fetchDashboard,
    getDashboardInterval
  );

  return {
    ...state,
    dashboard: state.data,
  };
}

export function usePublicMatches() {
  const state = usePollingResource(
    fetchMatches,
    getMatchesInterval
  );

  return {
    ...state,
    matches: state.data || [],
  };
}

export function usePublicMatchScorecard(
  matchId
) {
  const state = usePollingResource(
    getMatchScorecard,
    getScorecardInterval,
    matchId
  );

  return {
    ...state,
    scorecard: state.data,
  };
}

export function usePublicTournamentDetails(
  tournamentId
) {
  return usePollingResource(
    getTournamentDetails,
    getTournamentInterval,
    tournamentId
  );
}