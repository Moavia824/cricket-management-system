import axiosClient from './axiosClient';

export const getDashboard = async ({ signal } = {}) => {
  const response = await axiosClient.get('/dashboard', {
    signal,
  });

  if (response.data?.success !== true) {
    throw new Error(
      response.data?.message || 'Invalid dashboard response'
    );
  }

  const data = response.data.data;

  const requiredFields = [
    'liveMatches',
    'upcomingMatches',
    'recentResults',
    'activeTournaments',
  ];

  const isValid = requiredFields.every(
    (field) => Array.isArray(data?.[field])
  );

  if (!isValid) {
    throw new Error('Invalid dashboard data structure');
  }

  return data;
};