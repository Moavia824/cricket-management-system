import { useState } from 'react';

import Button from '../common/Button';
import Card from '../common/Card';

function toDateInput(value) {
  if (!value) return '';

  const date = new Date(value);

  return Number.isNaN(date.getTime())
    ? ''
    : date.toISOString().slice(0, 10);
}

function TournamentForm({
  tournament,
  onSubmit,
  onCancel,
  submitting,
  serverError,
}) {
  const isEditing = Boolean(tournament);

  const [form, setForm] = useState({
    name: tournament?.name || '',
    format: tournament?.format || 'T20',
    overs: tournament?.overs ?? 20,
    startDate: toDateInput(tournament?.startDate),
    endDate: toDateInput(tournament?.endDate),
  });

  const [validationError, setValidationError] =
    useState('');

  const handleChange = (event) => {
    const { name, value } = event.target;

    setValidationError('');

    setForm((previous) => {
      if (name === 'format') {
        return {
          ...previous,
          format: value,
          overs:
            value === 'T20'
              ? 20
              : value === 'ODI'
                ? 50
                : '',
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
    const overs = Number(form.overs);

    const today = new Date()
      .toISOString()
      .slice(0, 10);

    const startDateChanged =
      form.startDate !== toDateInput(tournament?.startDate);

    const endDateChanged =
      form.endDate !== toDateInput(tournament?.endDate);

    if (name.length < 3 || name.length > 100) {
      setValidationError(
        'Tournament name must contain 3 to 100 characters.'
      );
      return;
    }

    if (
      !Number.isInteger(overs) ||
      overs < 1 ||
      overs > 50
    ) {
      setValidationError(
        'Overs must be a whole number between 1 and 50.'
      );
      return;
    }

    if (!form.startDate || !form.endDate) {
      setValidationError(
        'Start date and end date are required.'
      );
      return;
    }

    if (
      (!isEditing || startDateChanged) &&
      form.startDate < today
    ) {
      setValidationError(
        'Start date cannot be in the past.'
      );
      return;
    }

    const effectiveStartDate =
      isEditing && !startDateChanged
        ? tournament.startDate
        : form.startDate;

    const effectiveEndDate =
      isEditing && !endDateChanged
        ? tournament.endDate
        : form.endDate;

    if (
      new Date(effectiveEndDate).getTime() <=
      new Date(effectiveStartDate).getTime()
    ) {
      setValidationError(
        'End date must be after start date.'
      );
      return;
    }

    const payload = isEditing
      ? {
          name,
          ...(startDateChanged && {
            startDate: form.startDate,
          }),
          ...(endDateChanged && {
            endDate: form.endDate,
          }),
        }
      : {
          name,
          format: form.format,
          overs,
          startDate: form.startDate,
          endDate: form.endDate,
        };

    setValidationError('');
    onSubmit(payload);
  };

  return (
    <Card className="management-form-card">
      <h2>
        {isEditing
          ? 'Edit Tournament'
          : 'Create Tournament'}
      </h2>

      {isEditing && (
        <p className="management-muted">
          Tournament format and overs cannot be changed
          after creation.
        </p>
      )}

      <form
        className="management-form"
        onSubmit={handleSubmit}
      >
        <fieldset disabled={submitting}>
          <div className="management-form-grid">
            <div className="management-field management-field--full">
              <label htmlFor="tournament-name">
                Tournament Name
              </label>

              <input
                id="tournament-name"
                name="name"
                value={form.name}
                onChange={handleChange}
                maxLength={100}
                placeholder="Enter tournament name"
                required
              />
            </div>

            <div className="management-field">
              <label htmlFor="tournament-format">
                Format
              </label>

              <select
                id="tournament-format"
                name="format"
                value={form.format}
                onChange={handleChange}
                disabled={isEditing}
                required
              >
                <option value="T20">T20</option>
                <option value="ODI">ODI</option>
                <option value="Custom">Custom</option>
              </select>
            </div>

            <div className="management-field">
              <label htmlFor="tournament-overs">
                Overs per Innings
              </label>

              <input
                id="tournament-overs"
                type="number"
                name="overs"
                min={1}
                max={50}
                step={1}
                value={form.overs}
                onChange={handleChange}
                disabled={
                  isEditing || form.format !== 'Custom'
                }
                required
              />
            </div>

            <div className="management-field">
              <label htmlFor="tournament-start-date">
                Start Date
              </label>

              <input
                id="tournament-start-date"
                type="date"
                name="startDate"
                value={form.startDate}
                onChange={handleChange}
                required
              />
            </div>

            <div className="management-field">
              <label htmlFor="tournament-end-date">
                End Date
              </label>

              <input
                id="tournament-end-date"
                type="date"
                name="endDate"
                value={form.endDate}
                onChange={handleChange}
                required
              />
            </div>
          </div>
        </fieldset>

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
            disabled={submitting}
          >
            {submitting
              ? 'Saving...'
              : isEditing
                ? 'Save Changes'
                : 'Create Tournament'}
          </Button>
        </div>
      </form>
    </Card>
  );
}

export default TournamentForm;