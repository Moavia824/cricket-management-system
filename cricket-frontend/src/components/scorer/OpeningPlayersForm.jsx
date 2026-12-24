import { useState } from 'react';

import Button from '../common/Button';
import Card from '../common/Card';

function OpeningPlayersForm({
  battingPlayers,
  bowlingPlayers,
  onSubmit,
  submitting,
  needsRefresh,
}) {
  const [striker, setStriker] = useState('');
  const [nonStriker, setNonStriker] = useState('');
  const [bowler, setBowler] = useState('');

  const validStriker = battingPlayers.some(
    (player) => player._id === striker
  );

  const validNonStriker = battingPlayers.some(
    (player) => player._id === nonStriker
  );

  const validBowler = bowlingPlayers.some(
    (player) => player._id === bowler
  );

  const canSubmit =
    validStriker &&
    validNonStriker &&
    validBowler &&
    new Set([
      striker,
      nonStriker,
      bowler,
    ]).size === 3 &&
    !submitting &&
    !needsRefresh;

  const handleSubmit = (event) => {
    event.preventDefault();

    if (!canSubmit) return;

    const confirmed = window.confirm(
      'Confirm the selected opening batsmen and bowler?'
    );

    if (!confirmed) return;

    onSubmit({
      striker,
      nonStriker,
      bowler,
    });
  };

  return (
    <Card className="opening-players-card">
      <h2>Opening Players</h2>

      <p>
        Select two opening batsmen and the opening bowler.
      </p>

      <form
        className="opening-players-form"
        onSubmit={handleSubmit}
      >
        <fieldset
          className="opening-players-fields"
          disabled={submitting || needsRefresh}
        >
          <div className="scorer-player-field">
            <label htmlFor="opening-striker">
              Striker
            </label>

            <select
              id="opening-striker"
              value={striker}
              onChange={(event) =>
                setStriker(event.target.value)
              }
              required
            >
              <option value="">
                Select striker
              </option>

              {battingPlayers.map((player) => (
                <option
                  key={player._id}
                  value={player._id}
                  disabled={
                    player._id === nonStriker
                  }
                >
                  {player.name}
                </option>
              ))}
            </select>
          </div>

          <div className="scorer-player-field">
            <label htmlFor="opening-non-striker">
              Non-Striker
            </label>

            <select
              id="opening-non-striker"
              value={nonStriker}
              onChange={(event) =>
                setNonStriker(event.target.value)
              }
              required
            >
              <option value="">
                Select non-striker
              </option>

              {battingPlayers.map((player) => (
                <option
                  key={player._id}
                  value={player._id}
                  disabled={
                    player._id === striker
                  }
                >
                  {player.name}
                </option>
              ))}
            </select>
          </div>

          <div className="scorer-player-field">
            <label htmlFor="opening-bowler">
              Opening Bowler
            </label>

            <select
              id="opening-bowler"
              value={bowler}
              onChange={(event) =>
                setBowler(event.target.value)
              }
              required
            >
              <option value="">
                Select opening bowler
              </option>

              {bowlingPlayers.map((player) => (
                <option
                  key={player._id}
                  value={player._id}
                >
                  {player.name}
                </option>
              ))}
            </select>
          </div>
        </fieldset>

        <div className="opening-players-actions">
          <Button
            type="submit"
            disabled={!canSubmit}
          >
            {submitting
              ? 'Saving Players...'
              : 'Confirm Opening Players'}
          </Button>
        </div>
      </form>
    </Card>
  );
}

export default OpeningPlayersForm;