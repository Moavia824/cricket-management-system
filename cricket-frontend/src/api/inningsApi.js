import axiosClient from './axiosClient';

export const getInningsById = async (
  inningsId,
  { signal } = {}
) => {
  const response = await axiosClient.get(
    `/innings/${inningsId}`,
    { signal }
  );

  const data = response.data?.data;

  if (
    response.data?.success !== true ||
    !data?._id ||
    !data?.match
  ) {
    throw new Error(
      response.data?.message ||
      'Unable to retrieve innings details.'
    );
  }

  return data;
};

export const setupInnings = async (
  inningsId,
  payload
) => {
  const response = await axiosClient.post(
    `/innings/${inningsId}/setup`,
    payload
  );

  const data = response.data?.data;

  if (
    response.data?.success !== true ||
    !data?._id ||
    !data.currentStriker ||
    !data.currentNonStriker ||
    !data.currentBowler
  ) {
    throw new Error(
      response.data?.message ||
      'Unable to confirm innings setup.'
    );
  }

  return response.data;
};