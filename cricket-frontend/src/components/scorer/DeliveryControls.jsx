import Card from '../common/Card';
import Button from '../common/Button';

import './DeliveryControls.css';

const runs = [0, 1, 2, 3, 4, 5, 6];

function DeliveryControls({
  onDelivery,
  disabled,
  submitting,
}) {
  const handleDelivery = (
    runsOffBat,
    boundary = 0
  ) => {
    if (disabled || submitting) return;

    onDelivery({
      runsOffBat,
      boundary,
      extras: {},
      wicket: null,
    });
  };

  return (
    <Card className="delivery-controls">
      <div className="delivery-controls-heading">
        <h2>Record Delivery</h2>

        {submitting && (
          <span role="status">
            Recording delivery...
          </span>
        )}
      </div>

      <section className="delivery-control-section">
        <h3>Runs off Bat — Non-boundary</h3>

        <div className="delivery-run-grid">
          {runs.map((run) => (
            <Button
              key={run}
              variant="secondary"
              className="delivery-run-button"
              aria-label={
                run === 0
                  ? 'Record dot ball'
                  : `Record ${run} non-boundary runs`
              }
              disabled={disabled || submitting}
              onClick={() =>
                handleDelivery(run)
              }
            >
              {run}
            </Button>
          ))}
        </div>
      </section>

      <section className="delivery-control-section">
        <h3>Boundaries</h3>

        <div className="delivery-boundary-grid">
          <Button
            className="delivery-boundary-four"
            disabled={disabled || submitting}
            onClick={() =>
              handleDelivery(4, 4)
            }
          >
            Four (4)
          </Button>

          <Button
            className="delivery-boundary-six"
            disabled={disabled || submitting}
            onClick={() =>
              handleDelivery(6, 6)
            }
          >
            Six (6)
          </Button>
        </div>
      </section>
    </Card>
  );
}

export default DeliveryControls;