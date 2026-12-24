import { useState } from 'react';

import Card from '../common/Card';
import Button from '../common/Button';

import WicketForm from './WicketForm';

import './DeliveryControls.css';

const deliveryModes = [
  { label: 'Normal', value: 'NORMAL' },
  { label: 'Wide', value: 'WIDE' },
  { label: 'No Ball', value: 'NO_BALL' },
  { label: 'Byes', value: 'BYE' },
  { label: 'Leg Byes', value: 'LEG_BYE' },
  { label: 'Wicket', value: 'WICKET' },
];

const runs = [0, 1, 2, 3, 4, 5, 6];

function DeliveryControls({
  strikerId,
  strikerName,
  fielders,
  onDelivery,
  disabled,
  submitting,
}) {
  const [mode, setMode] = useState('NORMAL');

  const controlsDisabled =
    disabled || submitting;

  const isBattingDelivery =
    mode === 'NORMAL' ||
    mode === 'NO_BALL';

  const availableRuns = isBattingDelivery
    ? runs
    : runs.slice(1);

  const handleDelivery = (
    value,
    boundary = 0
  ) => {
    if (controlsDisabled) return;

    let payload;

    switch (mode) {
      case 'NORMAL':
        payload = {
          runsOffBat: value,
          boundary,
          extras: {},
          wicket: null,
        };
        break;

      case 'WIDE':
        if (value !== 1 || boundary !== 0) {
          return;
        }

        payload = {
          runsOffBat: 0,
          boundary: 0,
          extras: { wides: 1 },
          wicket: null,
        };
        break;

      case 'NO_BALL':
        payload = {
          runsOffBat: value,
          boundary,
          extras: { noBalls: 1 },
          wicket: null,
        };
        break;

      case 'BYE':
        if (
          !runs.slice(1).includes(value) ||
          boundary !== 0
        ) {
          return;
        }

        payload = {
          runsOffBat: 0,
          boundary: 0,
          extras: { byes: value },
          wicket: null,
        };
        break;

      case 'LEG_BYE':
        if (
          !runs.slice(1).includes(value) ||
          boundary !== 0
        ) {
          return;
        }

        payload = {
          runsOffBat: 0,
          boundary: 0,
          extras: { legByes: value },
          wicket: null,
        };
        break;

      default:
        return;
    }

    onDelivery(payload);
  };

  const getRunsHeading = () => {
    switch (mode) {
      case 'NO_BALL':
        return 'Runs off Bat (+1 No-ball Penalty)';

      case 'BYE':
        return 'Bye Runs';

      case 'LEG_BYE':
        return 'Leg Bye Runs';

      default:
        return 'Runs off Bat — Non-boundary';
    }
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

      <div
        className="delivery-mode-selector"
        role="group"
        aria-label="Delivery type"
      >
        {deliveryModes.map((item) => (
          <Button
            key={item.value}
            variant={
              mode === item.value
                ? item.value === 'WICKET'
                  ? 'danger'
                  : 'primary'
                : 'secondary'
            }
            aria-pressed={
              mode === item.value
            }
            disabled={controlsDisabled}
            onClick={() =>
              setMode(item.value)
            }
          >
            {item.label}
          </Button>
        ))}
      </div>

      {mode !== 'NORMAL' &&
        mode !== 'WICKET' && (
          <div className="delivery-extra-notice">
            {mode === 'WIDE' ? (
              <p>
                Adds one extra run without increasing
                the legal ball count.
              </p>
            ) : mode === 'NO_BALL' ? (
              <p>
                Adds one penalty run plus any runs off
                the bat. Legal ball count remains unchanged.
              </p>
            ) : (
              <p>
                Runs are credited as extras.
                This counts as a legal delivery.
              </p>
            )}
          </div>
        )}

      {mode === 'WICKET' ? (
        <WicketForm
          strikerId={strikerId}
          strikerName={strikerName}
          fielders={fielders}
          onDelivery={onDelivery}
          disabled={controlsDisabled}
          submitting={submitting}
        />
      ) : mode === 'WIDE' ? (
        <section className="delivery-control-section">
          <h3>Wide Ball</h3>

          <Button
            className="delivery-wide-button"
            disabled={controlsDisabled}
            onClick={() =>
              handleDelivery(1)
            }
          >
            Record Wide (+1)
          </Button>
        </section>
      ) : (
        <>
          <section className="delivery-control-section">
            <h3>{getRunsHeading()}</h3>

            <div className="delivery-run-grid">
              {availableRuns.map((run) => (
                <Button
                  key={run}
                  variant="secondary"
                  className="delivery-run-button"
                  aria-label={
                    mode === 'NO_BALL'
                      ? `Record no-ball with ${run} runs off bat`
                      : mode === 'BYE'
                        ? `Record ${run} bye runs`
                        : mode === 'LEG_BYE'
                          ? `Record ${run} leg bye runs`
                          : run === 0
                            ? 'Record dot ball'
                            : `Record ${run} non-boundary runs`
                  }
                  disabled={controlsDisabled}
                  onClick={() =>
                    handleDelivery(run)
                  }
                >
                  {run}
                </Button>
              ))}
            </div>
          </section>

          {isBattingDelivery && (
            <section className="delivery-control-section">
              <h3>Boundaries</h3>

              <div className="delivery-boundary-grid">
                <Button
                  className="delivery-boundary-four"
                  disabled={controlsDisabled}
                  onClick={() =>
                    handleDelivery(4, 4)
                  }
                >
                  {mode === 'NO_BALL'
                    ? 'No Ball + Four'
                    : 'Four (4)'}
                </Button>

                <Button
                  className="delivery-boundary-six"
                  disabled={controlsDisabled}
                  onClick={() =>
                    handleDelivery(6, 6)
                  }
                >
                  {mode === 'NO_BALL'
                    ? 'No Ball + Six'
                    : 'Six (6)'}
                </Button>
              </div>
            </section>
          )}
        </>
      )}
    </Card>
  );
}

export default DeliveryControls;