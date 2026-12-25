import Button from '../common/Button';
import Card from '../common/Card';

import {
  formatScore,
} from '../../utils/cricketFormatters';

function InningsCompletionCard({
  innings,
  onComplete,
  submitting,
  needsRefresh,
}) {
  const isFirstInnings =
    innings.inningsNumber === 1;

  const oversCompleted =
    innings.legalBalls >= innings.oversLimit * 6;

  const allOut =
    innings.wickets >= 10;

  const targetAchieved =
    innings.target != null &&
    innings.totalRuns >= innings.target;

  let completionReason = '';

  if (targetAchieved) {
    completionReason = 'Target achieved';
  } else if (allOut) {
    completionReason = 'Batting team all out';
  } else if (oversCompleted) {
    completionReason = 'Maximum overs completed';
  }

  const canComplete =
    [1, 2].includes(innings.inningsNumber) &&
    innings.status === 'IN_PROGRESS' &&
    Boolean(completionReason) &&
    !submitting &&
    !needsRefresh;

  const handleComplete = () => {
    if (!canComplete) return;

    const message = isFirstInnings
      ? (
          `Complete the first innings?\n\n` +
          `Final score: ${formatScore(innings)}\n` +
          `Second innings target: ${innings.totalRuns + 1}\n\n` +
          `The second innings will be created automatically. ` +
          `You cannot undo first innings deliveries after completion.`
        )
      : (
          `Complete this match?\n\n` +
          `Final score: ${formatScore(innings)}\n\n` +
          `The official match result will be calculated and saved. ` +
          `Scoring and delivery undo will no longer be available.`
        );

    const confirmed = window.confirm(message);

    if (!confirmed) return;

    onComplete();
  };

  return (
    <Card className="scoring-ready-card">
      <h2>
        {isFirstInnings
          ? 'First Innings Ready to Complete'
          : 'Match Ready to Complete'}
      </h2>

      <p>
        Reason: <strong>{completionReason}</strong>
      </p>

      <p>
        Final score:{' '}
        <strong>{formatScore(innings)}</strong>

        {' in '}

        {innings.overs} overs
      </p>

      {isFirstInnings ? (
        <>
          <p>
            Next batting team:{' '}
            <strong>
              {innings.bowlingTeam?.name}
            </strong>
          </p>

          <p>
            Target:{' '}
            <strong>
              {innings.totalRuns + 1} runs
            </strong>
          </p>

          <p>
            Completing this innings will
            initialize the second innings automatically.
          </p>
        </>
      ) : (
        <p>
          Completing this match will calculate
          and publish the official match result.
        </p>
      )}

      <p>
        Check the delivery history before confirming.
        Completed innings cannot be undone.
      </p>

      {needsRefresh && (
        <p className="scorer-setup-warning">
          Resolve any pending delivery or refresh
          the match before completing the innings.
        </p>
      )}

      <Button
        onClick={handleComplete}
        disabled={!canComplete}
      >
        {submitting
          ? 'Completing...'
          : isFirstInnings
            ? 'Complete First Innings'
            : 'Complete Match'}
      </Button>
    </Card>
  );
}

export default InningsCompletionCard;