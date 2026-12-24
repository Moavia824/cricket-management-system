import axiosClient from './axiosClient';

export const getPlayers = async ({ signal } = {}) => {
  const response = await axiosClient.get('/players', {
    signal,
  });

  if (
    response.data?.success !== true ||
    !Array.isArray(response.data.data)
  ) {
    throw new Error(
      response.data?.message || 'Invalid players response'
    );
  }

  return response.data.data;
};

export const getPlayerById = async (
  playerId,
  { signal } = {}
) => {
  const response = await axiosClient.get(
    `/players/${playerId}`,
    { signal }
  );

  if (
    response.data?.success !== true ||
    !response.data.data?._id
  ) {
    throw new Error(
      response.data?.message || 'Invalid player response'
    );
  }

  return response.data.data;
};

export const getPlayerBattingStats = async (
  playerId,
  { signal } = {}
) => {
  const response = await axiosClient.get(
    `/players/${playerId}/batting-stats`,
    { signal }
  );

  if (
    response.data?.success !== true ||
    !response.data.data?.batting
  ) {
    throw new Error(
      response.data?.message || 'Invalid batting statistics response'
    );
  }

  return response.data.data.batting;
};

export const getPlayerBowlingStats = async (
  playerId,
  { signal } = {}
) => {
  const response = await axiosClient.get(
    `/players/${playerId}/bowling-stats`,
    { signal }
  );

  if (
    response.data?.success !== true ||
    !response.data.data?.bowling
  ) {
    throw new Error(
      response.data?.message || 'Invalid bowling statistics response'
    );
  }

  return response.data.data.bowling;
};

export const getPlayerProfile = async (
  playerId,
  { signal } = {}
) => {
  const [player, batting, bowling] = await Promise.all([
    getPlayerById(playerId, { signal }),
    getPlayerBattingStats(playerId, { signal }),
    getPlayerBowlingStats(playerId, { signal }),
  ]);

  return {
    player,
    batting,
    bowling,
  };
};

export const createPlayer = async (payload) => {
  const response = await axiosClient.post(
    '/players',
    payload
  );

  if (
    response.data?.success !== true ||
    !response.data.data?._id
  ) {
    throw new Error(
      response.data?.message ||
      'Unable to create player.'
    );
  }

  return response.data;
};

export const updatePlayer = async (
  playerId,
  payload
) => {
  const response = await axiosClient.put(
    `/players/${playerId}`,
    payload
  );

  if (
    response.data?.success !== true ||
    !response.data.data?._id
  ) {
    throw new Error(
      response.data?.message ||
      'Unable to update player.'
    );
  }

  return response.data;
};

export const deletePlayer = async (playerId) => {
  const response = await axiosClient.delete(
    `/players/${playerId}`
  );

  if (response.data?.success !== true) {
    throw new Error(
      response.data?.message ||
      'Unable to delete player.'
    );
  }

  return response.data;
};