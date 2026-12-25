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

export const recordDelivery = async (
  inningsId,
  payload
) => {
  const response = await axiosClient.post(
    `/innings/${inningsId}/deliveries`,
    payload
  );

  const data = response.data?.data;

  if (
    response.data?.success !== true ||
    !data?.ballEvent?._id ||
    data.ballEvent.clientEventId !== payload.clientEventId ||
    data?.innings?._id !== inningsId
  ) {
    throw new Error(
      response.data?.message ||
      'Unable to confirm delivery recording.'
    );
  }

  return response.data;
};

export const selectNextBatsman = async (
  inningsId,
  payload
) => {
  const response = await axiosClient.post(
    `/innings/${inningsId}/batsman`,
    payload
  );

  const data = response.data?.data;

  if (
    response.data?.success !== true ||
    data?._id !== inningsId ||
    (
      data.currentStriker !== payload.player &&
      data.currentNonStriker !== payload.player
    )
  ) {
    throw new Error(
      response.data?.message ||
      'Unable to confirm batsman selection.'
    );
  }

  return response.data;
};

export const selectBowler = async (
  inningsId,
  payload
) => {
  const response = await axiosClient.post(
    `/innings/${inningsId}/bowler`,
    payload
  );

  const data = response.data?.data;

  if (
    response.data?.success !== true ||
    data?._id !== inningsId ||
    data.currentBowler !== payload.bowler
  ) {
    throw new Error(
      response.data?.message ||
      'Unable to confirm bowler selection.'
    );
  }

  return response.data;
};

export const getActiveDeliveryHistory = async (
  inningsId,
  { signal } = {}
) => {
  const deliveries = [];

  let afterSequence = 0;

  while (true) {
    const response = await axiosClient.get(
      `/innings/${inningsId}/deliveries`,
      {
        signal,
        params: {
          limit: 100,
          afterSequence,
          includeUndone: false,
        },
      }
    );

    const result = response.data;

    if (
      result?.success !== true ||
      !Array.isArray(result.data) ||
      typeof result.hasMore !== 'boolean'
    ) {
      throw new Error(
        result?.message ||
        'Unable to retrieve delivery history.'
      );
    }

    deliveries.push(...result.data);

    if (!result.hasMore) {
      break;
    }

    if (
      !Number.isSafeInteger(result.nextCursor) ||
      result.nextCursor <= afterSequence
    ) {
      throw new Error(
        'Invalid delivery history cursor.'
      );
    }

    afterSequence = result.nextCursor;
  }

  return deliveries;
};

export const undoLastDelivery = async (
  inningsId,
  clientEventId
) => {
  const response = await axiosClient.post(
    `/innings/${inningsId}/undo`,
    {
      clientEventId,
    }
  );

  const data = response.data?.data;

  if (
    response.data?.success !== true ||
    data?.ballEvent?.clientEventId !== clientEventId ||
    data?.ballEvent?.isUndone !== true ||
    data?.innings?._id !== inningsId
  ) {
    throw new Error(
      response.data?.message ||
      'Unable to confirm delivery undo.'
    );
  }

  return response.data;
};

export const completeInnings = async (
  inningsId,
  inningsNumber
) => {
  if (![1, 2].includes(inningsNumber)) {
    throw new Error('Invalid innings number.');
  }

  const response = await axiosClient.post(
    `/innings/${inningsId}/complete`
  );

  const data = response.data?.data;

  if (response.data?.success !== true) {
    throw new Error(
      response.data?.message ||
      'Unable to complete innings.'
    );
  }

  if (inningsNumber === 1) {
    const validTransition =
      data?.firstInnings?._id === inningsId &&
      data.firstInnings.status === 'COMPLETED' &&
      Boolean(data?.secondInnings?._id) &&
      data.secondInnings.inningsNumber === 2 &&
      data.secondInnings.status === 'IN_PROGRESS' &&
      data.secondInnings.target ===
        data.firstInnings.totalRuns + 1;

    if (!validTransition) {
      throw new Error(
        'Unable to confirm second innings initialization.'
      );
    }
  } else {
    const validCompletion =
      data?.firstInnings?.status === 'COMPLETED' &&
      data?.secondInnings?._id === inningsId &&
      data.secondInnings.status === 'COMPLETED' &&
      data?.match?.status === 'COMPLETED' &&
      ['WIN', 'TIE'].includes(data?.result?.type);

    if (!validCompletion) {
      throw new Error(
        'Unable to confirm match completion.'
      );
    }
  }

  return response.data;
};