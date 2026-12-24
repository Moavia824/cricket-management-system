import { useState } from 'react';

import Button from '../common/Button';
import Card from '../common/Card';

function AbandonMatchForm({
  match,
  onSubmit,
  onCancel,
  submitting,
  serverError,
}) {
  const [reason, setReason] = useState('');

  const [validationError, setValidationError] =
    useState('');

  const handleSubmit = (event) => {
    event.preventDefault();

    const trimmedReason = reason.trim();

    if (
      trimmedReason.length < 1 ||
      trimmedReason.length > 200
    ) {
      setValidationError(
        'Abandonment reason must contain 1 to 200 characters.'
      );
      return;
    }

    setValidationError('');

    const confirmed = window.confirm(
      'Are you sure you want to abandon this match? ' +
      'This action cannot be reversed.'
    );

    if (!confirmed) return;

    onSubmit({
      reason: trimmedReason,
    });
  };

  return (
    <Card className="management-form-card">
      <h2>Abandon Match</h2>

      <p>
        <strong>
          {match.teamA?.name || 'Team A'}
          {' vs '}
          {match.teamB?.name || 'Team B'}
        </strong>
      </p>

      <div className="management-warning">
        Abandoning this match will end its scoring
        activity and may affect tournament standings.

        This action cannot be reversed.
      </div>

      <form
        className="management-form"
        onSubmit={handleSubmit}
      >
        <fieldset disabled={submitting}>
          <div className="management-field">
            <label htmlFor="abandonment-reason">
              Reason for Abandonment
            </label>

            <textarea
              id="abandonment-reason"
              value={reason}
              onChange={(event) => {
                setReason(event.target.value);
                setValidationError('');
              }}
              placeholder="Enter the reason for abandoning this match..."
              rows={4}
              maxLength={200}
              required
            />

            <span className="management-muted">
              {reason.length}/200 characters
            </span>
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
            variant="danger"
            disabled={
              submitting || !reason.trim()
            }
          >
            {submitting
              ? 'Abandoning...'
              : 'Confirm Abandonment'}
          </Button>
        </div>
      </form>
    </Card>
  );
}

export default AbandonMatchForm;