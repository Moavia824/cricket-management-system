import axiosClient from './axiosClient';

export const getDashboard = async () => {
  const response = await axiosClient.get('/dashboard');

  if (response.data?.success !== true) {
    throw new Error(
      response.data?.message || 'Invalid dashboard response'
    );
  }

  return response.data.data;
};