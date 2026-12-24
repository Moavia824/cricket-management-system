import { useState } from 'react';

import Button from '../common/Button';
import Card from '../common/Card';

function TeamForm({
  team,
  tournaments,
  initialTournamentId = '',
  onSubmit,
  onCancel,
  submitting,
  serverError,
}) {
  const isEditing = Boolean(team);

  const [form, setForm] = useState({
    name: team?.name || '',
    shortName: team?.shortName || '',
    tournament:
      team?.tournament?._id ||
      initialTournamentId,
  });

  const [validationError, setValidationError] =
    useState('');

  const handleChange = (event) => {
    const { name, value } = event.target;

    setValidationError('');

    setForm((previous) => ({
      ...previous,

      [name]:
        name === 'shortName'
          ? value.toUpperCase()
          : value,
    }));
  };

  const handleSubmit = (event) => {
    event.preventDefault();

    const name = form.name.trim();

    const shortName = form.shortName
      .trim()
      .toUpperCase();

    if (name.length < 3 || name.length > 100) {
      setValidationError(
        'Team name must contain 3 to 100 characters.'
      );
      return;
    }

    if (
      shortName.length < 2 ||
      shortName.length > 8
    ) {
      setValidationError(
        'Short name must contain 2 to 8 characters.'
      );
      return;
    }

    if (
      !isEditing &&
      !tournaments.some(
        (tournament) =>
          tournament._id === form.tournament
      )
    ) {
      setValidationError(
        'Please select a valid tournament.'
      );
      return;
    }

    const payload = isEditing
      ? {
          name,
          shortName,
        }
      : {
          name,
          shortName,
          tournament: form.tournament,
        };

    setValidationError('');

    onSubmit(payload);
  };

  return (
    <Card className="management-form-card">
      <h2>
        {isEditing ? 'Edit Team' : 'Create Team'}
      </h2>

      {isEditing && (
        <p className="management-muted">
          Tournament association cannot be changed
          after team creation.
        </p>
      )}

      <form
        className="management-form"
        onSubmit={handleSubmit}
      >
        <fieldset disabled={submitting}>
          <div className="management-form-grid">
            {/* Team Name */}

            <div className="management-field">
              <label htmlFor="team-name">
                Team Name
              </label>

              <input
                id="team-name"
                name="name"
                type="text"
                value={form.name}
                onChange={handleChange}
                maxLength={100}
                placeholder="Enter team name"
                required
              />
            </div>

            {/* Short Name */}

            <div className="management-field">
              <label htmlFor="team-short-name">
                Short Name
              </label>

              <input
                id="team-short-name"
                name="shortName"
                type="text"
                value={form.shortName}
                onChange={handleChange}
                maxLength={8}
                placeholder="Example: DT"
                required
              />
            </div>

            {/* Tournament */}

            <div className="management-field management-field--full">
              <label htmlFor="team-tournament">
                Tournament
              </label>

              {isEditing ? (
                <input
                  id="team-tournament"
                  value={
                    team?.tournament?.name ||
                    'Tournament unavailable'
                  }
                  disabled
                />
              ) : (
                <select
                  id="team-tournament"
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
                      {tournament.format}
                      {' — '}
                      {tournament.status}
                    </option>
                  ))}
                </select>
              )}
            </div>
          </div>
        </fieldset>

        {(validationError || serverError) && (
          <p
            className="management-error"
            role="alert"
          >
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
            disabled={submitting}
          >
            {submitting
              ? 'Saving...'
              : isEditing
                ? 'Save Changes'
                : 'Create Team'}
          </Button>
        </div>
      </form>
    </Card>
  );
}

export default TeamForm;