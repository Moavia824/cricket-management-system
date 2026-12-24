import Card from '../common/Card';
import EmptyState from '../common/EmptyState';

import {
  formatPlayerRole,
} from '../../utils/cricketFormatters';

function LineupSelector({
  team,
  players,
  selectedPlayers,
  onToggle,
  readOnly = false,
  disabled = false,
}) {
  const selectedCount = selectedPlayers.length;

  const isComplete = selectedCount === 11;

  const playerMap = new Map(
    players.map((player) => [
      player._id,
      player,
    ])
  );

  return (
    <Card className="lineup-selector">
      <header className="lineup-selector-header">
        <div>
          <h2>{team?.name || 'Unknown team'}</h2>

          <p>
            {readOnly
              ? 'Saved Playing XI'
              : `${players.length} registered players`}
          </p>
        </div>

        <strong
          className={`lineup-count ${
            isComplete ? 'lineup-count--complete' : ''
          }`}
          aria-live="polite"
        >
          {selectedCount}/11
        </strong>
      </header>

      <progress
        className="lineup-progress"
        value={selectedCount}
        max={11}
        aria-label={`${team?.name || 'Team'} selection`}
      />

      {!readOnly && players.length < 11 && (
        <p className="management-error" role="alert">
          At least 11 registered players are required.
        </p>
      )}

      {readOnly ? (
        selectedCount === 0 ? (
          <EmptyState
            title="No saved lineup"
            message="Playing XI has not been configured."
          />
        ) : (
          <ol className="lineup-saved-list">
            {selectedPlayers.map((playerId, index) => {
              const player = playerMap.get(playerId);

              return (
                <li
                  key={playerId}
                  className="lineup-saved-player"
                >
                  <span className="lineup-player-number">
                    {index + 1}
                  </span>

                  <div className="lineup-player-info">
                    <strong>
                      {player?.name || 'Player unavailable'}
                    </strong>

                    {player && (
                      <span>
                        {formatPlayerRole(player.role)}
                      </span>
                    )}
                  </div>
                </li>
              );
            })}
          </ol>
        )
      ) : players.length === 0 ? (
        <EmptyState
          title="No eligible players"
          message="Register players before configuring the lineup."
        />
      ) : (
        <div
          className="lineup-player-list"
          role="group"
          aria-label={`${team?.name || 'Team'} players`}
        >
          {players.map((player) => {
            const isSelected =
              selectedPlayers.includes(player._id);

            const isDisabled =
              disabled ||
              (!isSelected && selectedCount >= 11);

            return (
              <label
                key={player._id}
                className={`lineup-player-row ${
                  isSelected
                    ? 'lineup-player-row--selected'
                    : ''
                }`}
              >
                <input
                  type="checkbox"
                  checked={isSelected}
                  disabled={isDisabled}
                  onChange={() =>
                    onToggle(player._id)
                  }
                />

                <div className="lineup-player-info">
                  <strong>{player.name}</strong>

                  <span>
                    {formatPlayerRole(player.role)}
                  </span>
                </div>
              </label>
            );
          })}
        </div>
      )}
    </Card>
  );
}

export default LineupSelector;