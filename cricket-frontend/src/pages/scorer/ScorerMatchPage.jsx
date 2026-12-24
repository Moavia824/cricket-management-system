import { useRef, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { ArrowLeft } from 'lucide-react';

import { startMatch } from '../../api/matchApi';

import useMatchScorecard from '../../hooks/useMatchScorecard';

import TossForm from '../../components/scorer/TossForm';
import MatchSummary from '../../components/matches/MatchSummary';

import Button from '../../components/common/Button';
import Card from '../../components/common/Card';
import Loader from '../../components/common/Loader';
import ErrorState from '../../components/common/ErrorState';
import EmptyState from '../../components/common/EmptyState';
import StatusBadge from '../../components/common/StatusBadge';

import { formatScore } from '../../utils/cricketFormatters';

import './ScorerMatchPage.css';

function LiveInningsSummary({ innings }) {
  const activeInnings = innings.find(
    (item) => item.status === 'IN_PROGRESS'
  );

  if (!activeInnings) {
    return (
      <EmptyState
        title="No innings in progress"
        message="Refresh to check the current match state."
      />
    );
  }

  return (
    <Card className="scorer-current-innings">
      <div className="scorer-innings-heading">
        <h2>
          Innings {activeInnings.inningsNumber}
        </h2>

        <StatusBadge
          status={activeInnings.status}
        />
      </div>

      <h3>
        {activeInnings.battingTeam?.name ||
          'Unknown batting team'}
      </h3>

      <strong className="scorer-current-score">
        {formatScore(activeInnings)}
      </strong>

      <p>
        {activeInnings.overs} /{' '}
        {activeInnings.oversLimit} overs
      </p>

      <div className="scorer-current-innings-teams">
        <p>
          <strong>Batting:</strong>{' '}
          {activeInnings.battingTeam?.name || '—'}
        </p>

        <p>
          <strong>Bowling:</strong>{' '}
          {activeInnings.bowlingTeam?.name || '—'}
        </p>
      </div>

      {activeInnings.target != null && (
        <p>
          <strong>Target:</strong>{' '}
          {activeInnings.target} runs
        </p>
      )}
    </Card>
  );
}

function ScorerMatchContent({ matchId }) {
  const {
    scorecard,
    loading,
    error,
    refresh,
  } = useMatchScorecard(matchId);

  const [submitting, setSubmitting] =
    useState(false);

  const [actionError, setActionError] =
    useState('');

  const [successMessage, setSuccessMessage] =
    useState('');

  const [needsRefresh, setNeedsRefresh] =
    useState(false);

  const startLock = useRef(false);

  const handleRefresh = () => {
    if (startLock.current) return;

    setActionError('');
    setSuccessMessage('');
    setNeedsRefresh(false);

    refresh();
  };

  const handleStart = async (payload) => {
    if (
      startLock.current ||
      needsRefresh ||
      scorecard?.match?.status !== 'SCHEDULED'
    ) {
      return;
    }

    startLock.current = true;

    setSubmitting(true);
    setActionError('');
    setSuccessMessage('');

    try {
      const response = await startMatch(
        matchId,
        payload
      );

      setSuccessMessage(
        response.message ||
        'Match started successfully.'
      );

      refresh();
    } catch (error) {
      const status = error.response?.status;

      const mustRefresh =
        !status ||
        status === 409 ||
        status >= 500;

      const message =
        error.response?.data?.message ||
        error.message ||
        'Unable to start the match.';

      setNeedsRefresh(mustRefresh);

      setActionError(
        mustRefresh
          ? `${message} Refresh to verify the current match state before trying again.`
          : message
      );
    } finally {
      startLock.current = false;
      setSubmitting(false);
    }
  };

  const match = scorecard?.match;

  return (
    <div className="scorer-match-page">
      <div className="scorer-match-navigation">
        <Link
          to="/scorer/matches"
          className="scorer-back-link"
        >
          <ArrowLeft
            size={18}
            aria-hidden="true"
          />

          All Scorer Matches
        </Link>

        <Button
          variant="secondary"
          onClick={handleRefresh}
          disabled={loading || submitting}
        >
          Refresh
        </Button>
      </div>

      <h1>Scorer Match Workspace</h1>

      {successMessage && (
        <p
          className="scorer-action-success"
          role="status"
        >
          {successMessage}
        </p>
      )}

      {actionError && (
        <p
          className="scorer-action-error"
          role="alert"
        >
          {actionError}
        </p>
      )}

      {loading ? (
        <Loader message="Fetching match details..." />
      ) : error ? (
        <ErrorState
          message={error}
          onRetry={handleRefresh}
        />
      ) : match ? (
        <>
          <MatchSummary
            match={match}
            innings={scorecard.innings}
          />

          {match.status === 'SCHEDULED' ? (
            <TossForm
              match={match}
              onStart={handleStart}
              submitting={submitting}
              needsRefresh={needsRefresh}
            />
          ) : match.status === 'LIVE' ? (
            <LiveInningsSummary
              innings={scorecard.innings}
            />
          ) : (
            <Card className="scorer-closed-match">
              <StatusBadge status={match.status} />

              <h2>Scoring unavailable</h2>

              <p>
                This match is not available
                for scoring.
              </p>

              <Link
                to={`/matches/${matchId}`}
                className="btn btn--secondary"
              >
                View Public Scorecard
              </Link>
            </Card>
          )}
        </>
      ) : null}
    </div>
  );
}

function ScorerMatchPage() {
  const { matchId } = useParams();

  return (
    <ScorerMatchContent
      key={matchId}
      matchId={matchId}
    />
  );
}

export default ScorerMatchPage;