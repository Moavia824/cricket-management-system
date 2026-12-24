import axiosClient from './axiosClient';
import { getPlayers } from './playerApi';
import { getMatches } from './matchApi';

export const getTeams = async ({ signal } = {}) => {
  const response = await axiosClient.get('/teams', {
    signal,
  });

  if (
    response.data?.success !== true ||
    !Array.isArray(response.data.data)
  ) {
    throw new Error(
      response.data?.message || 'Invalid teams response'
    );
  }

  return response.data.data;
};

export const getTeamById = async (teamId, { signal } = {}) => {
  const response = await axiosClient.get(
    `/teams/${teamId}`,
    { signal }
  );

  if (
    response.data?.success !== true ||
    !response.data.data?._id
  ) {
    throw new Error(
      response.data?.message || 'Invalid team response'
    );
  }

  return response.data.data;
};

export const getTeamDetails = async (
  teamId,
  { signal } = {}
) => {
  const [team, allPlayers, allMatches] = await Promise.all([
    getTeamById(teamId, { signal }),
    getPlayers({ signal }),
    getMatches({ signal }),
  ]);

  const players = allPlayers.filter(
    (player) => String(player.team?._id || '') === teamId
  );

  const matches = allMatches.filter(
    (match) =>
      String(match.teamA?._id || '') === teamId ||
      String(match.teamB?._id || '') === teamId
  );

  return {
    team,
    players,
    matches,
  };
};

export const createTeam = async (payload) => {
  const response = await axiosClient.post(
    '/teams',
    payload
  );

  if (
    response.data?.success !== true ||
    !response.data.data?._id
  ) {
    throw new Error(
      response.data?.message ||
      'Unable to create team.'
    );
  }

  return response.data;
};

export const updateTeam = async (teamId, payload) => {
  const response = await axiosClient.put(
    `/teams/${teamId}`,
    payload
  );

  if (
    response.data?.success !== true ||
    !response.data.data?._id
  ) {
    throw new Error(
      response.data?.message ||
      'Unable to update team.'
    );
  }

  return response.data;
};

export const deleteTeam = async (teamId) => {
  const response = await axiosClient.delete(
    `/teams/${teamId}`
  );

  if (response.data?.success !== true) {
    throw new Error(
      response.data?.message ||
      'Unable to delete team.'
    );
  }

  return response.data;
};