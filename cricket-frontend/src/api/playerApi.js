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