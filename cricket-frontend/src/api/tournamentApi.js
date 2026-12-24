import axiosClient from './axiosClient';
import { getTeams } from './teamApi';
import { getMatches } from './matchApi';

export const getTournaments = async ({ signal } = {}) => {
  const response = await axiosClient.get('/tournaments', {
    signal,
  });

  if (
    response.data?.success !== true ||
    !Array.isArray(response.data.data)
  ) {
    throw new Error(
      response.data?.message || 'Invalid tournaments response'
    );
  }

  return response.data.data;
};

export const getTournamentById = async (id, { signal } = {}) => {
  const response = await axiosClient.get(`/tournaments/${id}`, {
    signal,
  });

  if (
    response.data?.success !== true ||
    !response.data.data?._id
  ) {
    throw new Error(
      response.data?.message || 'Invalid tournament response'
    );
  }

  return response.data.data;
};

export const getTournamentDetails = async (
  tournamentId,
  { signal } = {}
) => {
  const [tournament, allTeams, allMatches] = await Promise.all([
    getTournamentById(tournamentId, { signal }),
    getTeams({ signal }),
    getMatches({ signal }),
  ]);

  const teams = allTeams.filter(
    (team) =>
      String(team.tournament?._id || '') === tournamentId
  );

  const matches = allMatches.filter(
    (match) =>
      String(match.tournament?._id || '') === tournamentId
  );

  return {
    tournament,
    teams,
    matches,
  };
};

export const getTournamentPointsTable = async (
  tournamentId,
  { signal } = {}
) => {
  const response = await axiosClient.get(
    `/tournaments/${tournamentId}/points-table`,
    { signal }
  );

  if (
    response.data?.success !== true ||
    !Array.isArray(response.data.data?.pointsTable)
  ) {
    throw new Error(
      response.data?.message ||
      'Invalid points table response'
    );
  }

  return response.data.data;
};

export const getTournamentLeaderboards = async (
  tournamentId,
  { signal, limit = 10 } = {}
) => {
  const response = await axiosClient.get(
    `/tournaments/${tournamentId}/leaderboards`,
    {
      signal,
      params: { limit },
    }
  );

  const data = response.data?.data;

  if (
    response.data?.success !== true ||
    !Array.isArray(data?.mostRuns) ||
    !Array.isArray(data?.mostWickets) ||
    !Array.isArray(data?.bestStrikeRate) ||
    !Array.isArray(data?.bestEconomy) ||
    !Number.isInteger(
      data?.qualificationCriteria?.minimumBattingBalls
    ) ||
    !Number.isInteger(
      data?.qualificationCriteria?.minimumBowlingBalls
    )
  ) {
    throw new Error(
      response.data?.message ||
      'Invalid tournament leaderboards response'
    );
  }

  return data;
};

export const createTournament = async (payload) => {
  const response = await axiosClient.post(
    '/tournaments',
    payload
  );

  if (
    response.data?.success !== true ||
    !response.data.data?._id
  ) {
    throw new Error(
      response.data?.message ||
      'Unable to create tournament.'
    );
  }

  return response.data;
};

export const updateTournament = async (
  tournamentId,
  payload
) => {
  const response = await axiosClient.put(
    `/tournaments/${tournamentId}`,
    payload
  );

  if (
    response.data?.success !== true ||
    !response.data.data?._id
  ) {
    throw new Error(
      response.data?.message ||
      'Unable to update tournament.'
    );
  }

  return response.data;
};

export const deleteTournament = async (tournamentId) => {
  const response = await axiosClient.delete(
    `/tournaments/${tournamentId}`
  );

  if (response.data?.success !== true) {
    throw new Error(
      response.data?.message ||
      'Unable to delete tournament.'
    );
  }

  return response.data;
};

export const completeTournament = async (
  tournamentId
) => {
  const response = await axiosClient.post(
    `/tournaments/${tournamentId}/complete`
  );

  if (
    response.data?.success !== true ||
    !response.data.data?._id
  ) {
    throw new Error(
      response.data?.message ||
      'Unable to complete tournament.'
    );
  }

  return response.data;
};