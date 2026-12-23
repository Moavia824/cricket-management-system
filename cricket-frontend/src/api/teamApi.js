import axiosClient from './axiosClient';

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