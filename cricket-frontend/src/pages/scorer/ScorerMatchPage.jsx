import { useRef, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { ArrowLeft } from 'lucide-react';

import { startMatch } from '../../api/matchApi';
import { setupInnings } from '../../api/inningsApi';

import useMatchScorecard from '../../hooks/useMatchScorecard';

import TossForm from '../../components/scorer/TossForm';
import LiveScoringConsole from '../../components/scorer/LiveScoringConsole';
import MatchSummary from '../../components/matches/MatchSummary';

import Button from '../../components/common/Button';
import Card from '../../components/common/Card';
import Loader from '../../components/common/Loader';
import ErrorState from '../../components/common/ErrorState';
import EmptyState from '../../components/common/EmptyState';
import StatusBadge from '../../components/common/StatusBadge';

import './ScorerMatchPage.css';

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

  const mutationLock = useRef(false);

  const match = scorecard?.match;

  const activeInnings = scorecard?.innings.find(
    (innings) =>
      innings.status === 'IN_PROGRESS'
  );

  const handleRefresh = () => {
    if (mutationLock.current) return;

    setActionError('');
    setSuccessMessage('');
    setNeedsRefresh(false);

    refresh();
  };

  const executeMutation = async (
    operation,
    fallbackMessage
  ) => {
    if (
      mutationLock.current ||
      needsRefresh ||
      loading
    ) {
      return;
    }

    mutationLock.current = true;

    setSubmitting(true);
    setActionError('');
    setSuccessMessage('');

    try {
      const response = await operation();

      setSuccessMessage(
        response.message || fallbackMessage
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
        'Unable to complete the scoring operation.';

      setNeedsRefresh(mustRefresh);

      setActionError(
        mustRefresh
          ? `${message} Refresh to verify the current match state before trying again.`
          : message
      );
    } finally {
      mutationLock.current = false;
      setSubmitting(false);
    }
  };

  const handleStart = (payload) => {
    if (match?.status !== 'SCHEDULED') {
      return;
    }

    return executeMutation(
      () => startMatch(matchId, payload),
      'Match started successfully.'
    );
  };

  const handleSetup = (
    inningsId,
    payload
  ) => {
    if (
      match?.status !== 'LIVE' ||
      activeInnings?.inningsId !== inningsId
    ) {
      return;
    }

    return executeMutation(
      () => setupInnings(inningsId, payload),
      'Opening players configured successfully.'
    );
  };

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
            activeInnings ? (
              <LiveScoringConsole
                key={activeInnings.inningsId}
                matchId={matchId}
                inningsId={activeInnings.inningsId}
                onSetup={handleSetup}
                onRefresh={handleRefresh}
                submitting={submitting}
                needsRefresh={needsRefresh}
              />
            ) : (
              <EmptyState
                title="No innings in progress"
                message="Refresh to check the current match state."
              />
            )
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