export const getDeliveryExtras = (delivery) => {
  const extras = delivery.extras || {};

  return (
    (extras.wides ?? 0) +
    (extras.noBalls ?? 0) +
    (extras.byes ?? 0) +
    (extras.legByes ?? 0)
  );
};

export const getDeliveryRuns = (delivery) => {
  return (
    delivery.runsOffBat +
    getDeliveryExtras(delivery)
  );
};

export const formatDeliveryBall = (delivery) => {
  const over = Math.floor(
    delivery.legalBallsBefore / 6
  );

  const ball =
    (delivery.legalBallsBefore % 6) + 1;

  return `${over}.${ball}`;
};

export const formatDeliveryOutcome = (delivery) => {
  const extras = delivery.extras || {};

  const outcomes = [];

  if (delivery.wicket) {
    outcomes.push('W');
  }

  if (delivery.runsOffBat > 0) {
    outcomes.push(String(delivery.runsOffBat));
  }

  if (extras.wides > 0) {
    outcomes.push(`${extras.wides}Wd`);
  }

  if (extras.noBalls > 0) {
    outcomes.push(`${extras.noBalls}Nb`);
  }

  if (extras.byes > 0) {
    outcomes.push(`${extras.byes}B`);
  }

  if (extras.legByes > 0) {
    outcomes.push(`${extras.legByes}LB`);
  }

  return outcomes.length > 0
    ? outcomes.join(' + ')
    : '0';
};

export const groupDeliveriesByOver = (deliveries) => {
  const overs = new Map();

  for (const delivery of deliveries) {
    const overNumber =
      Math.floor(delivery.legalBallsBefore / 6) + 1;

    if (!overs.has(overNumber)) {
      overs.set(overNumber, {
        overNumber,
        deliveries: [],
        runs: 0,
        wickets: 0,
        legalBalls: 0,
      });
    }

    const over = overs.get(overNumber);

    over.deliveries.push(delivery);

    over.runs += getDeliveryRuns(delivery);

    if (delivery.wicket) {
      over.wickets += 1;
    }

    if (delivery.isLegalDelivery) {
      over.legalBalls += 1;
    }
  }

  return [...overs.values()];
};