import { useState } from 'react';

import Button from '../common/Button';
import Card from '../common/Card';

import {
  PLAYER_ROLES,
  formatPlayerRole,
} from '../../utils/cricketFormatters';

function PlayerForm({
  player,
  teams,
  tournaments,
  initialTournamentId = '',
  initialTeamId = '',
  onSubmit,
  onCancel,
  submitting,
  serverError,
}) {
  const isEditing = Boolean(player);

  const [form, setForm] = useState({
    name: player?.name || '',
    role: player?.role || 'BATSMAN',

    tournament:
      player?.team?.tournament?._id ||
      initialTournamentId,

    team:
      player?.team?._id ||
      initialTeamId,
  });

  const [validationError, setValidationError] =
    useState('');

  const availableTeams = teams.filter(
    (team) =>
      team.tournament?._id === form.tournament
  );

  const handleChange = (event) => {
    const { name, value } = event.target;

    setValidationError('');

    setForm((previous) => {
      if (name === 'tournament') {
        return {
          ...previous,
          tournament: value,
          team: '',
        };
      }

      return {
        ...previous,
        [name]: value,
      };
    });
  };

  const handleSubmit = (event) => {
    event.preventDefault();

    const name = form.name.trim();

    if (name.length < 3 || name.length > 100) {
      setValidationError(
        'Player name must contain 3 to 100 characters.'
      );
      return;
    }

    if (!PLAYER_ROLES.includes(form.role)) {
      setValidationError(
        'Please select a valid player role.'
      );
      return;
    }

    if (!isEditing && !form.tournament) {
      setValidationError(
        'Please select a tournament.'
      );
      return;
    }

    if (
      !isEditing &&
      !availableTeams.some(
        (team) => team._id === form.team
      )
    ) {
      setValidationError(
        'Please select a valid team.'
      );
      return;
    }

    const payload = isEditing
      ? {
          name,
          role: form.role,
        }
      : {
          name,
          role: form.role,
          team: form.team,
        };

    setValidationError('');

    onSubmit(payload);
  };

  return (
    <Card className="management-form-card">
      <h2>
        {isEditing ? 'Edit Player' : 'Create Player'}
      </h2>

      {isEditing && (
        <p className="management-muted">
          Team and tournament associations cannot
          be changed after player creation.
        </p>
      )}

      <form
        className="management-form"
        onSubmit={handleSubmit}
      >
        <fieldset disabled={submitting}>
          <div className="management-form-grid">
            {/* Player Name */}

            <div className="management-field">
              <label htmlFor="player-name">
                Player Name
              </label>

              <input
                id="player-name"
                name="name"
                type="text"
                value={form.name}
                onChange={handleChange}
                maxLength={100}
                placeholder="Enter player name"
                required
              />
            </div>

            {/* Player Role */}

            <div className="management-field">
              <label htmlFor="player-role">
                Player Role
              </label>

              <select
                id="player-role"
                name="role"
                value={form.role}
                onChange={handleChange}
                required
              >
                {PLAYER_ROLES.map((role) => (
                  <option key={role} value={role}>
                    {formatPlayerRole(role)}
                  </option>
                ))}
              </select>
            </div>

            {/* Tournament */}

            <div className="management-field">
              <label htmlFor="player-tournament">
                Tournament
              </label>

              {isEditing ? (
                <input
                  id="player-tournament"
                  value={
                    player?.team?.tournament?.name ||
                    'Tournament unavailable'
                  }
                  disabled
                />
              ) : (
                <select
                  id="player-tournament"
                  name="tournament"
                  value={form.tournament}
                  onChange={handleChange}
                  required
                >
                  <option value="">
                    Select Tournament
                  </option>

                  {tournaments.map((tournament) => (
                    <option
                      key={tournament._id}
                      value={tournament._id}
                    >
                      {tournament.name}
                      {' — '}
                      {tournament.status}
                    </option>
                  ))}
                </select>
              )}
            </div>

            {/* Team */}

            <div className="management-field">
              <label htmlFor="player-team">
                Team
              </label>

              {isEditing ? (
                <input
                  id="player-team"
                  value={
                    player?.team?.name ||
                    'Team unavailable'
                  }
                  disabled
                />
              ) : (
                <select
                  id="player-team"
                  name="team"
                  value={form.team}
                  onChange={handleChange}
                  disabled={
                    !form.tournament ||
                    availableTeams.length === 0
                  }
                  required
                >
                  <option value="">
                    Select Team
                  </option>

                  {availableTeams.map((team) => (
                    <option
                      key={team._id}
                      value={team._id}
                    >
                      {team.name}
                    </option>
                  ))}
                </select>
              )}
            </div>
          </div>
        </fieldset>

        {!isEditing &&
          form.tournament &&
          availableTeams.length === 0 && (
            <p className="management-muted">
              No teams are registered in this tournament.
              Create a team before adding players.
            </p>
          )}

        {(validationError || serverError) && (
          <p className="management-error" role="alert">
            {validationError || serverError}
          </p>
        )}

        <div className="management-form-actions">
          <Button
            variant="secondary"
            onClick={onCancel}
            disabled={submitting}
          >
            Cancel
          </Button>

          <Button
            type="submit"
            disabled={
              submitting ||
              (!isEditing && availableTeams.length === 0)
            }
          >
            {submitting
              ? 'Saving...'
              : isEditing
                ? 'Save Changes'
                : 'Create Player'}
          </Button>
        </div>
      </form>
    </Card>
  );
}

export default PlayerForm;