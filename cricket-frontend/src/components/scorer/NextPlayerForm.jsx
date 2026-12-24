import { useId, useState } from 'react';

import Button from '../common/Button';
import Card from '../common/Card';

import './NextPlayerForm.css';

function NextPlayerForm({
  title,
  description,
  label,
  players,
  buttonLabel,
  emptyMessage,
  onSubmit,
  submitting,
  needsRefresh,
}) {
  const fieldId = useId();

  const [selectedPlayer, setSelectedPlayer] =
    useState('');

  const eligiblePlayers = players.filter(
    (player) => !player.disabledReason
  );

  const validSelection = eligiblePlayers.some(
    (player) => player._id === selectedPlayer
  );

  const canSubmit =
    validSelection &&
    !submitting &&
    !needsRefresh;

  const handleSubmit = (event) => {
    event.preventDefault();

    if (!canSubmit) return;

    const player = eligiblePlayers.find(
      (player) => player._id === selectedPlayer
    );

    const confirmed = window.confirm(
      `Confirm ${player.name} as ${label.toLowerCase()}?`
    );

    if (!confirmed) return;

    onSubmit(selectedPlayer);
  };

  return (
    <Card className="next-player-card">
      <h2>{title}</h2>

      <p>{description}</p>

      <form
        className="next-player-form"
        onSubmit={handleSubmit}
      >
        <div className="scorer-player-field">
          <label htmlFor={fieldId}>
            {label}
          </label>

          <select
            id={fieldId}
            value={selectedPlayer}
            onChange={(event) =>
              setSelectedPlayer(event.target.value)
            }
            disabled={
              submitting ||
              needsRefresh ||
              eligiblePlayers.length === 0
            }
            required
          >
            <option value="">
              Select player
            </option>

            {players.map((player) => (
              <option
                key={player._id}
                value={player._id}
                disabled={
                  Boolean(player.disabledReason)
                }
              >
                {player.name}

                {player.detail
                  ? ` — ${player.detail}`
                  : ''}

                {player.disabledReason
                  ? ` (${player.disabledReason})`
                  : ''}
              </option>
            ))}
          </select>
        </div>

        <p className="next-player-count">
          {eligiblePlayers.length} eligible players
        </p>

        {eligiblePlayers.length === 0 && (
          <p
            className="next-player-warning"
            role="status"
          >
            {emptyMessage}
          </p>
        )}

        <div className="next-player-actions">
          <Button
            type="submit"
            disabled={!canSubmit}
          >
            {submitting
              ? 'Saving Player...'
              : buttonLabel}
          </Button>
        </div>
      </form>
    </Card>
  );
}

export default NextPlayerForm;