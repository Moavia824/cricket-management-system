import axiosClient from './axiosClient';

const normalizeMatch = (match) => {
  const result = match.result;

  if (!result?.winnerTeam) {
    return match;
  }

  const winnerId =
    result.winnerTeam?._id || result.winnerTeam;

  const winnerTeam = [match.teamA, match.teamB].find(
    (team) => team && String(team._id) === String(winnerId)
  );

  return {
    ...match,

    result: {
      ...result,
      winnerTeam: winnerTeam || null,
    },
  };
};

export const getMatches = async ({ signal } = {}) => {
  const response = await axiosClient.get('/matches', {
    signal,
  });

  if (
    response.data?.success !== true ||
    !Array.isArray(response.data.data)
  ) {
    throw new Error(
      response.data?.message || 'Invalid matches response'
    );
  }

  return response.data.data.map(normalizeMatch);
};

export const getMatchScorecard = async (
  matchId,
  { signal } = {}
) => {
  const response = await axiosClient.get(
    `/matches/${matchId}/scorecard`,
    { signal }
  );

  const data = response.data?.data;

  if (
    response.data?.success !== true ||
    !data?.match?._id ||
    !Array.isArray(data?.innings)
  ) {
    throw new Error(
      response.data?.message || 'Invalid scorecard response'
    );
  }

  return data;
};

export const createMatch = async (payload) => {
  const response = await axiosClient.post(
    '/matches',
    payload
  );

  if (
    response.data?.success !== true ||
    !response.data.data?._id
  ) {
    throw new Error(
      response.data?.message ||
      'Unable to schedule match.'
    );
  }

  return response.data;
};

export const updateMatch = async (
  matchId,
  payload
) => {
  const response = await axiosClient.put(
    `/matches/${matchId}`,
    payload
  );

  if (
    response.data?.success !== true ||
    !response.data.data?._id
  ) {
    throw new Error(
      response.data?.message ||
      'Unable to reschedule match.'
    );
  }

  return response.data;
};

export const deleteMatch = async (matchId) => {
  const response = await axiosClient.delete(
    `/matches/${matchId}`
  );

  if (response.data?.success !== true) {
    throw new Error(
      response.data?.message ||
      'Unable to delete match.'
    );
  }

  return response.data;
};

export const getMatchById = async (
  matchId,
  { signal } = {}
) => {
  const response = await axiosClient.get(
    `/matches/${matchId}`,
    { signal }
  );

  if (
    response.data?.success !== true ||
    !response.data.data?._id
  ) {
    throw new Error(
      response.data?.message ||
      'Unable to retrieve match details.'
    );
  }

  return normalizeMatch(response.data.data);
};

export const setPlayingXI = async (
  matchId,
  payload
) => {
  const response = await axiosClient.put(
    `/matches/${matchId}/lineup`,
    payload
  );

  if (
    response.data?.success !== true ||
    !response.data.data?._id
  ) {
    throw new Error(
      response.data?.message ||
      'Unable to configure Playing XI.'
    );
  }

  return response.data;
};

export const abandonMatch = async (
  matchId,
  payload
) => {
  const response = await axiosClient.post(
    `/matches/${matchId}/abandon`,
    payload
  );

  if (
    response.data?.success !== true ||
    !response.data.data?.match?._id
  ) {
    throw new Error(
      response.data?.message ||
      'Unable to abandon match.'
    );
  }

  return response.data;
};

export const startMatch = async (
  matchId,
  payload
) => {
  const response = await axiosClient.post(
    `/matches/${matchId}/start`,
    payload
  );

  const data = response.data?.data;

  if (
    response.data?.success !== true ||
    !data?.match?._id ||
    !data?.innings?._id ||
    data.match.status !== 'LIVE'
  ) {
    throw new Error(
      response.data?.message ||
      'Unable to confirm match initialization.'
    );
  }

  return response.data;
};