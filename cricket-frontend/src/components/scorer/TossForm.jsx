import { useState } from 'react';

import Button from '../common/Button';
import Card from '../common/Card';

const supportedFormats = ['T20', 'ODI', 'Custom'];

function TossForm({
  match,
  onStart,
  submitting,
  needsRefresh,
}) {
  const [tossWinner, setTossWinner] = useState('');
  const [tossDecision, setTossDecision] = useState('');

  const teams = [
    match.teamA,
    match.teamB,
  ].filter((team) => team?._id);

  const winner = teams.find(
    (team) => team._id === tossWinner
  );

  const loser = teams.find(
    (team) => team._id !== tossWinner
  );

  const format = match.tournament?.format;
  const overs = match.tournament?.overs;

  const isSupportedFormat =
    supportedFormats.includes(format);

  const validOvers =
    Number.isInteger(overs) &&
    overs >= 1 &&
    (format !== 'T20' || overs === 20) &&
    (format !== 'ODI' || overs === 50);

  const hasValidTeams =
    teams.length === 2 &&
    teams[0]._id !== teams[1]._id;

  const validDecision =
    ['BAT', 'BOWL'].includes(tossDecision);

  const battingTeam =
    winner && validDecision
      ? tossDecision === 'BAT'
        ? winner
        : loser
      : null;

  const bowlingTeam =
    winner && validDecision
      ? tossDecision === 'BAT'
        ? loser
        : winner
      : null;

  const canConfigure =
    match.status === 'SCHEDULED' &&
    isSupportedFormat &&
    validOvers &&
    hasValidTeams;

  const canSubmit =
    canConfigure &&
    Boolean(winner) &&
    Boolean(battingTeam) &&
    Boolean(bowlingTeam) &&
    !submitting &&
    !needsRefresh;

  const handleSubmit = (event) => {
    event.preventDefault();

    if (!canSubmit) return;

    const confirmed = window.confirm(
      `${winner.name} won the toss and elected to ` +
      `${tossDecision.toLowerCase()}.\n\n` +
      'Start this match and initialize the first innings?'
    );

    if (!confirmed) return;

    onStart({
      tossWinner,
      tossDecision,
    });
  };

  return (
    <Card className="scorer-toss-card">
      <h2>Match Initialization</h2>

      <p className="scorer-setup-description">
        Record the toss result to begin the match.
      </p>

      {!canConfigure && (
        <p
          className="scorer-setup-warning"
          role="alert"
        >
          {!isSupportedFormat
            ? 'This tournament format is not supported for scoring.'
            : !validOvers
              ? 'Invalid tournament overs configuration.'
              : !hasValidTeams
                ? 'Both participating teams must be available.'
                : 'This match cannot be started.'}
        </p>
      )}

      <div className="scorer-format-summary">
        <span>Format: {format || 'Unavailable'}</span>

        <span>
          Overs per innings: {overs ?? '—'}
        </span>
      </div>

      <form
        className="scorer-toss-form"
        onSubmit={handleSubmit}
      >
        <fieldset
          className="scorer-toss-fieldset"
          disabled={
            !canConfigure ||
            submitting ||
            needsRefresh
          }
        >
          <legend>Toss Winner</legend>

          <div className="toss-option-grid">
            {teams.map((team) => (
              <label
                key={team._id}
                className={`toss-option ${
                  tossWinner === team._id
                    ? 'toss-option--selected'
                    : ''
                }`}
              >
                <input
                  type="radio"
                  name="tossWinner"
                  value={team._id}
                  checked={
                    tossWinner === team._id
                  }
                  onChange={(event) =>
                    setTossWinner(event.target.value)
                  }
                  required
                />

                <span>{team.name}</span>
              </label>
            ))}
          </div>
        </fieldset>

        <fieldset
          className="scorer-toss-fieldset"
          disabled={
            !canConfigure ||
            !winner ||
            submitting ||
            needsRefresh
          }
        >
          <legend>Toss Decision</legend>

          <div className="toss-option-grid">
            {['BAT', 'BOWL'].map((decision) => (
              <label
                key={decision}
                className={`toss-option ${
                  tossDecision === decision
                    ? 'toss-option--selected'
                    : ''
                }`}
              >
                <input
                  type="radio"
                  name="tossDecision"
                  value={decision}
                  checked={
                    tossDecision === decision
                  }
                  onChange={(event) =>
                    setTossDecision(event.target.value)
                  }
                  required
                />

                <span>
                  {decision === 'BAT'
                    ? 'Bat First'
                    : 'Bowl First'}
                </span>
              </label>
            ))}
          </div>
        </fieldset>

        {battingTeam && bowlingTeam && (
          <div className="scorer-innings-preview">
            <h3>First Innings Preview</h3>

            <p>
              <strong>Batting Team:</strong>{' '}
              {battingTeam.name}
            </p>

            <p>
              <strong>Bowling Team:</strong>{' '}
              {bowlingTeam.name}
            </p>

            <p>
              <strong>Overs Limit:</strong>{' '}
              {overs}
            </p>
          </div>
        )}

        <div className="scorer-start-actions">
          <Button
            type="submit"
            disabled={!canSubmit}
          >
            {submitting
              ? 'Starting Match...'
              : 'Start Match'}
          </Button>
        </div>
      </form>
    </Card>
  );
}

export default TossForm;