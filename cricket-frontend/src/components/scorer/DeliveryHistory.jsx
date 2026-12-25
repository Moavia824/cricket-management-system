import { Undo2 } from 'lucide-react';

import Button from '../common/Button';
import Card from '../common/Card';

import {
  formatDeliveryBall,
  formatDeliveryOutcome,
  groupDeliveriesByOver,
} from '../../utils/deliveryFormatters';

import './DeliveryHistory.css';

function DeliveryToken({ delivery }) {
  const extras = delivery.extras || {};

  const hasExtras =
    extras.wides > 0 ||
    extras.noBalls > 0 ||
    extras.byes > 0 ||
    extras.legByes > 0;

  let variant = 'normal';

  if (delivery.wicket) {
    variant = 'wicket';
  } else if (hasExtras) {
    variant = 'extra';
  } else if (delivery.boundary > 0) {
    variant = 'boundary';
  }

  return (
    <span
      className={
        `delivery-token delivery-token--${variant}`
      }
    >
      {formatDeliveryOutcome(delivery)}
    </span>
  );
}

function DeliveryList({ deliveries }) {
  return (
    <ul className="delivery-history-list">
      {deliveries.map((delivery) => (
        <li
          key={delivery._id}
          className="delivery-history-item"
        >
          <span className="delivery-ball-number">
            {formatDeliveryBall(delivery)}
          </span>

          <DeliveryToken delivery={delivery} />

          <div className="delivery-history-description">
            <strong>
              {delivery.bowler?.name ||
                'Unknown bowler'}

              {' to '}

              {delivery.striker?.name ||
                'Unknown batsman'}
            </strong>

            {delivery.wicket ? (
              <span>
                {delivery.wicket.playerOut?.name ||
                  'Batsman'}

                {' — '}

                {delivery.wicket.kind.replaceAll(
                  '_',
                  ' '
                )}

                {delivery.wicket.fielder?.name
                  ? ` (${delivery.wicket.fielder.name})`
                  : ''}
              </span>
            ) : delivery.boundary > 0 ? (
              <span>
                {delivery.boundary === 4
                  ? 'Four'
                  : 'Six'}
              </span>
            ) : null}

            {!delivery.isLegalDelivery && (
              <span>Illegal delivery</span>
            )}
          </div>
        </li>
      ))}
    </ul>
  );
}

function DeliveryHistory({
  deliveries,
  onUndo,
  submitting,
  needsRefresh,
}) {
  const latestDelivery = deliveries.at(-1);

  const recentDeliveries = deliveries.slice(-6);

  const overs = groupDeliveriesByOver(
    deliveries
  );

  const canUndo =
    Boolean(latestDelivery?.clientEventId) &&
    !submitting &&
    !needsRefresh;

  const handleUndo = () => {
    if (!canUndo) return;

    const ball = formatDeliveryBall(
      latestDelivery
    );

    const outcome = formatDeliveryOutcome(
      latestDelivery
    );

    const confirmed = window.confirm(
      `Undo the latest delivery?\n\n` +
      `Ball: ${ball}\n` +
      `Outcome: ${outcome}\n\n` +
      `Runs, wickets, extras and player positions ` +
      `will be restored to their previous state. ` +
      `Any subsequent batsman or bowler selection ` +
      `will also be reversed.`
    );

    if (!confirmed) return;

    onUndo(latestDelivery.clientEventId);
  };

  return (
    <Card className="delivery-history">
      <div className="delivery-history-heading">
        <div>
          <h2>Delivery History</h2>

          <p>
            {deliveries.length} recorded deliveries
          </p>
        </div>

        <Button
          variant="danger"
          disabled={!canUndo}
          onClick={handleUndo}
        >
          <Undo2
            size={18}
            aria-hidden="true"
          />

          Undo Last Delivery
        </Button>
      </div>

      {deliveries.length === 0 ? (
        <p className="delivery-history-empty">
          No deliveries recorded yet.
        </p>
      ) : (
        <>
          <section className="recent-deliveries">
            <h3>Recent Deliveries</h3>

            <ul
              className="recent-delivery-tokens"
              aria-label="Last six recorded deliveries"
            >
              {recentDeliveries.map((delivery) => (
                <li key={delivery._id}>
                  <DeliveryToken
                    delivery={delivery}
                  />

                  <span className="recent-ball-label">
                    {formatDeliveryBall(delivery)}
                  </span>
                </li>
              ))}
            </ul>
          </section>

          <section className="delivery-over-section">
            <h3>Over-wise History</h3>

            <div className="delivery-over-list">
              {[...overs].reverse().map((over) => (
                <details
                  key={over.overNumber}
                  className="delivery-over"
                >
                  <summary>
                    <span>
                      Over {over.overNumber}

                      {over.legalBalls === 6
                        ? ''
                        : ' (Incomplete)'}
                    </span>

                    <strong>
                      {over.runs}R / {over.wickets}W
                    </strong>
                  </summary>

                  <DeliveryList
                    deliveries={over.deliveries}
                  />
                </details>
              ))}
            </div>
          </section>
        </>
      )}
    </Card>
  );
}

export default DeliveryHistory;