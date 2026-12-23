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