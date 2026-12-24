import { useState } from 'react';

import Button from '../common/Button';

import './WicketForm.css';

const dismissalTypes = [
  { label: 'Bowled', value: 'BOWLED' },
  { label: 'Caught', value: 'CAUGHT' },
  { label: 'LBW', value: 'LBW' },
  { label: 'Stumped', value: 'STUMPED' },
  { label: 'Hit Wicket', value: 'HIT_WICKET' },
];

function WicketForm({
  strikerId,
  strikerName,
  fielders,
  onDelivery,
  disabled,
  submitting,
}) {
  const [kind, setKind] = useState('');
  const [fielder, setFielder] = useState('');

  const requiresFielder =
    ['CAUGHT', 'STUMPED'].includes(kind);

  const validDismissal = dismissalTypes.some(
    (type) => type.value === kind
  );

  const validFielder = fielders.some(
    (player) => player._id === fielder
  );

  const canSubmit =
    Boolean(strikerId) &&
    validDismissal &&
    (!requiresFielder || validFielder) &&
    !disabled &&
    !submitting;

  const handleSubmit = (event) => {
    event.preventDefault();

    if (!canSubmit) return;

    const dismissal = dismissalTypes.find(
      (type) => type.value === kind
    );

    const confirmed = window.confirm(
      `Record wicket for ${strikerName}?\n\n` +
      `Dismissal: ${dismissal.label}`
    );

    if (!confirmed) return;

    onDelivery({
      runsOffBat: 0,
      boundary: 0,
      extras: {},
      wicket: {
        kind,
        playerOut: strikerId,
        fielder: requiresFielder
          ? fielder
          : null,
      },
    });
  };

  return (
    <form
      className="wicket-form"
      onSubmit={handleSubmit}
    >
      <h3>Record Wicket</h3>

      <div className="wicket-player-info">
        <span>Player Out</span>

        <strong>
          {strikerName || 'Unknown player'}
        </strong>
      </div>

      <fieldset
        className="wicket-form-fields"
        disabled={disabled || submitting}
      >
        <div className="wicket-form-field">
          <label htmlFor="dismissal-type">
            Dismissal Type
          </label>

          <select
            id="dismissal-type"
            value={kind}
            onChange={(event) => {
              setKind(event.target.value);
              setFielder('');
            }}
            required
          >
            <option value="">
              Select dismissal type
            </option>

            {dismissalTypes.map((type) => (
              <option
                key={type.value}
                value={type.value}
              >
                {type.label}
              </option>
            ))}
          </select>
        </div>

        {requiresFielder && (
          <div className="wicket-form-field">
            <label htmlFor="wicket-fielder">
              {kind === 'STUMPED'
                ? 'Stumping Fielder'
                : 'Catching Fielder'}
            </label>

            <select
              id="wicket-fielder"
              value={fielder}
              onChange={(event) =>
                setFielder(event.target.value)
              }
              required
            >
              <option value="">
                Select fielder
              </option>

              {fielders.map((player) => (
                <option
                  key={player._id}
                  value={player._id}
                >
                  {player.name}
                </option>
              ))}
            </select>

            {fielders.length === 0 && (
              <p role="alert">
                No eligible fielders are available.
              </p>
            )}
          </div>
        )}
      </fieldset>

      <div className="wicket-warning">
        This records a zero-run legal delivery
        and dismisses the current striker.
      </div>

      <div className="wicket-form-actions">
        <Button
          type="submit"
          variant="danger"
          disabled={!canSubmit}
        >
          {submitting
            ? 'Recording Wicket...'
            : 'Confirm Wicket'}
        </Button>
      </div>
    </form>
  );
}

export default WicketForm;