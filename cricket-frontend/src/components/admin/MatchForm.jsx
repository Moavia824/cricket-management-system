import { useState } from 'react';

import Button from '../common/Button';
import Card from '../common/Card';

import {
  formatTournamentDate,
} from '../../utils/cricketFormatters';

function toDateTimeInput(value) {
  if (!value) return '';

  const date = new Date(value);

  if (Number.isNaN(date.getTime())) {
    return '';
  }

  const pad = (number) =>
    String(number).padStart(2, '0');

  const year = date.getFullYear();
  const month = pad(date.getMonth() + 1);
  const day = pad(date.getDate());

  const hours = pad(date.getHours());
  const minutes = pad(date.getMinutes());

  return `${year}-${month}-${day}T${hours}:${minutes}`;
}

function isWithinTournament(date, tournament) {
  const start = new Date(tournament.startDate);
  const end = new Date(tournament.endDate);

  start.setUTCHours(0, 0, 0, 0);
  end.setUTCHours(23, 59, 59, 999);

  return date >= start && date <= end;
}

function MatchForm({
  match,
  teams,
  tournaments,
  initialTournamentId = '',
  onSubmit,
  onCancel,
  submitting,
  serverError,
}) {
  const isEditing = Boolean(match);

  const [form, setForm] = useState({
    tournament:
      match?.tournament?._id ||
      initialTournamentId,

    teamA: match?.teamA?._id || '',
    teamB: match?.teamB?._id || '',

    matchDate: toDateTimeInput(match?.matchDate),
  });

  const [validationError, setValidationError] =
    useState('');

  const eligibleTournaments = tournaments.filter(
    (tournament) =>
      ['UPCOMING', 'LIVE'].includes(
        tournament.status
      )
  );

  const selectedTournament =
    eligibleTournaments.find(
      (tournament) =>
        tournament._id === form.tournament
    );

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
          teamA: '',
          teamB: '',
          matchDate: '',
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

    if (!selectedTournament) {
      setValidationError(
        'Select an upcoming or live tournament.'
      );
      return;
    }

    if (!isEditing) {
      const validTeamA = availableTeams.some(
        (team) => team._id === form.teamA
      );

      const validTeamB = availableTeams.some(
        (team) => team._id === form.teamB
      );

      if (!validTeamA || !validTeamB) {
        setValidationError(
          'Please select two valid teams.'
        );
        return;
      }

      if (form.teamA === form.teamB) {
        setValidationError(
          'Team A and Team B cannot be the same team.'
        );
        return;
      }
    }

    const matchDate = new Date(form.matchDate);

    if (Number.isNaN(matchDate.getTime())) {
      setValidationError(
        'Please select a valid match date and time.'
      );
      return;
    }

    if (
      !isWithinTournament(
        matchDate,
        selectedTournament
      )
    ) {
      setValidationError(
        'Match date must be within tournament dates.'
      );
      return;
    }

    const payload = isEditing
      ? {
          matchDate: matchDate.toISOString(),
        }
      : {
          tournament: form.tournament,
          teamA: form.teamA,
          teamB: form.teamB,
          matchDate: matchDate.toISOString(),
        };

    setValidationError('');

    onSubmit(payload);
  };

  return (
    <Card className="management-form-card">
      <h2>
        {isEditing
          ? 'Reschedule Match'
          : 'Schedule Match'}
      </h2>

      {isEditing && (
        <p className="management-muted">
          Only the match date and time can be changed.
          Teams and tournament are fixed.
        </p>
      )}

      <form
        className="management-form"
        onSubmit={handleSubmit}
      >
        <fieldset disabled={submitting}>
          <div className="management-form-grid">
            {/* Tournament */}

            <div className="management-field management-field--full">
              <label htmlFor="match-tournament">
                Tournament
              </label>

              {isEditing ? (
                <input
                  id="match-tournament"
                  value={
                    match.tournament?.name ||
                    'Tournament unavailable'
                  }
                  disabled
                />
              ) : (
                <select
                  id="match-tournament"
                  name="tournament"
                  value={form.tournament}
                  onChange={handleChange}
                  required
                >
                  <option value="">
                    Select Tournament
                  </option>

                  {eligibleTournaments.map(
                    (tournament) => (
                      <option
                        key={tournament._id}
                        value={tournament._id}
                      >
                        {tournament.name}
                        {' — '}
                        {tournament.status}
                      </option>
                    )
                  )}
                </select>
              )}

              {selectedTournament && (
                <p className="management-muted">
                  Tournament dates:{' '}
                  {formatTournamentDate(
                    selectedTournament.startDate
                  )}
                  {' – '}
                  {formatTournamentDate(
                    selectedTournament.endDate
                  )}
                  {' (UTC calendar dates)'}
                </p>
              )}
            </div>

            {/* Team A */}

            <div className="management-field">
              <label htmlFor="match-team-a">
                Team A
              </label>

              {isEditing ? (
                <input
                  id="match-team-a"
                  value={
                    match.teamA?.name || 'Unknown team'
                  }
                  disabled
                />
              ) : (
                <select
                  id="match-team-a"
                  name="teamA"
                  value={form.teamA}
                  onChange={handleChange}
                  disabled={
                    !form.tournament ||
                    availableTeams.length < 2
                  }
                  required
                >
                  <option value="">
                    Select Team A
                  </option>

                  {availableTeams
                    .filter(
                      (team) =>
                        team._id !== form.teamB
                    )
                    .map((team) => (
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

            {/* Team B */}

            <div className="management-field">
              <label htmlFor="match-team-b">
                Team B
              </label>

              {isEditing ? (
                <input
                  id="match-team-b"
                  value={
                    match.teamB?.name || 'Unknown team'
                  }
                  disabled
                />
              ) : (
                <select
                  id="match-team-b"
                  name="teamB"
                  value={form.teamB}
                  onChange={handleChange}
                  disabled={
                    !form.tournament ||
                    availableTeams.length < 2
                  }
                  required
                >
                  <option value="">
                    Select Team B
                  </option>

                  {availableTeams
                    .filter(
                      (team) =>
                        team._id !== form.teamA
                    )
                    .map((team) => (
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

            {/* Match Date */}

            <div className="management-field management-field--full">
              <label htmlFor="match-date">
                Match Date and Time
              </label>

              <input
                id="match-date"
                type="datetime-local"
                name="matchDate"
                value={form.matchDate}
                onChange={handleChange}
                required
              />

              <span className="management-muted">
                Enter the time in your local time zone.
              </span>
            </div>
          </div>
        </fieldset>

        {!isEditing &&
          form.tournament &&
          availableTeams.length < 2 && (
            <p className="management-muted">
              At least two registered teams are required
              to schedule a match.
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
              !selectedTournament ||
              (!isEditing && availableTeams.length < 2)
            }
          >
            {submitting
              ? 'Saving...'
              : isEditing
                ? 'Save Changes'
                : 'Schedule Match'}
          </Button>
        </div>
      </form>
    </Card>
  );
}

export default MatchForm;