import { useRef, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { ArrowLeft } from "lucide-react";

import { startMatch } from "../../api/matchApi";

import {
  setupInnings,
  recordDelivery,
  selectNextBatsman,
  selectBowler,
  undoLastDelivery,
  completeInnings,
} from "../../api/inningsApi";

import useMatchScorecard from "../../hooks/useMatchScorecard";

import TossForm from "../../components/scorer/TossForm";
import LiveScoringConsole from "../../components/scorer/LiveScoringConsole";
import MatchSummary from "../../components/matches/MatchSummary";

import Button from "../../components/common/Button";
import Card from "../../components/common/Card";
import Loader from "../../components/common/Loader";
import ErrorState from "../../components/common/ErrorState";
import EmptyState from "../../components/common/EmptyState";
import StatusBadge from "../../components/common/StatusBadge";

import "./ScorerMatchPage.css";

const getPendingKey = (matchId) => `cricket-pending-delivery:${matchId}`;

const readPendingDelivery = (matchId) => {
  try {
    const stored = sessionStorage.getItem(getPendingKey(matchId));

    const delivery = JSON.parse(stored);

    if (delivery?.inningsId && delivery?.payload?.clientEventId) {
      return delivery;
    }

    return null;
  } catch {
    return null;
  }
};

function ScorerMatchContent({ matchId }) {
  const { scorecard, loading, error, refresh } = useMatchScorecard(matchId);

  const [submitting, setSubmitting] = useState(false);

  const [actionError, setActionError] = useState("");

  const [successMessage, setSuccessMessage] = useState("");

  const [needsRefresh, setNeedsRefresh] = useState(false);

  const [pendingDelivery, setPendingDelivery] = useState(() =>
    readPendingDelivery(matchId),
  );

  const mutationLock = useRef(false);

  const match = scorecard?.match;

  const activeInnings = scorecard?.innings.find(
    (innings) => innings.status === "IN_PROGRESS",
  );

  const clearPendingDelivery = () => {
    try {
      sessionStorage.removeItem(getPendingKey(matchId));
    } catch {
      // Retaining an already recorded event ID is
      // safer than generating a replacement retry ID.
    }

    setPendingDelivery(null);
  };

  const handleRefresh = () => {
    if (mutationLock.current) return;

    setActionError("");
    setSuccessMessage("");
    setNeedsRefresh(false);

    refresh();
  };

  const executeMutation = async (
    operation,
    fallbackMessage,
    { deliveryAttempt = null } = {},
  ) => {
    if (
      mutationLock.current ||
      loading ||
      (!deliveryAttempt && (needsRefresh || pendingDelivery))
    ) {
      return;
    }

    mutationLock.current = true;

    setSubmitting(true);
    setActionError("");
    setSuccessMessage("");

    try {
      const response = await operation();

      if (deliveryAttempt) {
        clearPendingDelivery();
      }

      setNeedsRefresh(false);

      setSuccessMessage(response.message || fallbackMessage);

      refresh();
    } catch (error) {
      const status = error.response?.status;

      const uncertainFailure = !status || status === 408 || status >= 500;

      const mustRefresh = uncertainFailure || status === 404 || status === 409;

      const message =
        error.response?.data?.message ||
        error.message ||
        "Unable to complete the scoring operation.";

      if (deliveryAttempt && !uncertainFailure) {
        clearPendingDelivery();
      }

      setNeedsRefresh(mustRefresh);

      if (deliveryAttempt && uncertainFailure) {
        setActionError(
          `${message} Delivery status is uncertain. ` +
            "Retry the same delivery instead of recording a new one.",
        );
      } else {
        setActionError(
          mustRefresh
            ? `${message} Refresh to verify the current match state.`
            : message,
        );
      }
    } finally {
      mutationLock.current = false;
      setSubmitting(false);
    }
  };

  const handleStart = (payload) => {
    if (match?.status !== "SCHEDULED") {
      return;
    }

    return executeMutation(
      () => startMatch(matchId, payload),
      "Match started successfully.",
    );
  };

  const handleSetup = (inningsId, payload) => {
    if (match?.status !== "LIVE" || activeInnings?.inningsId !== inningsId) {
      return;
    }

    return executeMutation(
      () => setupInnings(inningsId, payload),
      "Opening players configured successfully.",
    );
  };

  const handleNextBatsman = (inningsId, payload) => {
    if (match?.status !== "LIVE" || activeInnings?.inningsId !== inningsId) {
      return;
    }

    return executeMutation(
      () => selectNextBatsman(inningsId, payload),
      "Next batsman selected successfully.",
    );
  };

  const handleNextBowler = (inningsId, payload) => {
    if (match?.status !== "LIVE" || activeInnings?.inningsId !== inningsId) {
      return;
    }

    return executeMutation(
      () => selectBowler(inningsId, payload),
      "Next bowler selected successfully.",
    );
  };

  const handleUndo = (inningsId, clientEventId) => {
    if (
      mutationLock.current ||
      loading ||
      submitting ||
      needsRefresh ||
      pendingDelivery ||
      match?.status !== "LIVE" ||
      activeInnings?.inningsId !== inningsId ||
      !clientEventId
    ) {
      return;
    }

    return executeMutation(
      () => undoLastDelivery(inningsId, clientEventId),
      "Delivery undone successfully.",
    );
  };

  const handleCompleteInnings = (inningsId) => {
    if (
      mutationLock.current ||
      loading ||
      submitting ||
      needsRefresh ||
      pendingDelivery ||
      match?.status !== "LIVE" ||
      activeInnings?.inningsId !== inningsId
    ) {
      return;
    }

    const inningsNumber = activeInnings.inningsNumber;

    if (![1, 2].includes(inningsNumber)) {
      return;
    }

    return executeMutation(
      () => completeInnings(inningsId, inningsNumber),
      inningsNumber === 1
        ? "First innings completed successfully."
        : "Match completed successfully.",
    );
  };

  const submitDelivery = (deliveryAttempt) => {
    return executeMutation(
      () => recordDelivery(deliveryAttempt.inningsId, deliveryAttempt.payload),
      "Delivery recorded successfully.",
      { deliveryAttempt },
    );
  };

  const handleDelivery = (inningsId, payload) => {
    if (
      mutationLock.current ||
      loading ||
      submitting ||
      needsRefresh ||
      pendingDelivery ||
      match?.status !== "LIVE" ||
      activeInnings?.inningsId !== inningsId
    ) {
      return;
    }

    let deliveryAttempt;

    try {
      deliveryAttempt = {
        inningsId,
        payload: {
          ...payload,
          clientEventId: crypto.randomUUID(),
        },
      };

      sessionStorage.setItem(
        getPendingKey(matchId),
        JSON.stringify(deliveryAttempt),
      );
    } catch {
      setActionError(
        "Unable to prepare a recoverable delivery request. " +
          "No delivery was submitted.",
      );

      return;
    }

    setPendingDelivery(deliveryAttempt);

    return submitDelivery(deliveryAttempt);
  };

  const handleRetryDelivery = () => {
    if (!pendingDelivery || mutationLock.current) {
      return;
    }

    return submitDelivery(pendingDelivery);
  };

  const scoringActionsBlocked = needsRefresh || Boolean(pendingDelivery);

  return (
    <div className="scorer-match-page">
      <div className="scorer-match-navigation">
        <Link to="/scorer/matches" className="scorer-back-link">
          <ArrowLeft size={18} aria-hidden="true" />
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
        <p className="scorer-action-success" role="status">
          {successMessage}
        </p>
      )}

      {actionError && (
        <p className="scorer-action-error" role="alert">
          {actionError}
        </p>
      )}

      {pendingDelivery && !submitting && (
        <Card className="pending-delivery-card">
          <h2>Pending Delivery</h2>

          <p>
            A previous delivery has not been confirmed. Resolve it before
            recording another delivery.
          </p>

          <p>Runs off bat: {pendingDelivery.payload.runsOffBat}</p>

          <p>Boundary: {pendingDelivery.payload.boundary || "None"}</p>

          <p>
            Extras:{" "}
            {[
              {
                label: "Wide",
                value: pendingDelivery.payload.extras?.wides,
              },
              {
                label: "No Ball",
                value: pendingDelivery.payload.extras?.noBalls,
              },
              {
                label: "Byes",
                value: pendingDelivery.payload.extras?.byes,
              },
              {
                label: "Leg Byes",
                value: pendingDelivery.payload.extras?.legByes,
              },
            ]
              .filter((extra) => extra.value > 0)
              .map((extra) => `${extra.label}: ${extra.value}`)
              .join(", ") || "None"}
          </p>

          {pendingDelivery.payload.wicket && (
            <>
              <p>
                Dismissal:{" "}
                {pendingDelivery.payload.wicket.kind.replaceAll("_", " ")}
              </p>

              <p>
                Dismissed Player ID: {pendingDelivery.payload.wicket.playerOut}
              </p>

              {pendingDelivery.payload.wicket.fielder && (
                <p>Fielder ID: {pendingDelivery.payload.wicket.fielder}</p>
              )}
            </>
          )}

          <Button
            variant="secondary"
            onClick={handleRetryDelivery}
            disabled={loading || submitting}
          >
            Retry Same Delivery
          </Button>
        </Card>
      )}

      {loading ? (
        <Loader message="Fetching match details..." />
      ) : error ? (
        <ErrorState message={error} onRetry={handleRefresh} />
      ) : match ? (
        <>
          <MatchSummary match={match} innings={scorecard.innings} />

          {match.status === "SCHEDULED" ? (
            <TossForm
              match={match}
              onStart={handleStart}
              submitting={submitting}
              needsRefresh={scoringActionsBlocked}
            />
          ) : match.status === "LIVE" ? (
            activeInnings ? (
              <LiveScoringConsole
                key={activeInnings.inningsId}
                matchId={matchId}
                inningsId={activeInnings.inningsId}
                onSetup={handleSetup}
                onDelivery={handleDelivery}
                onNextBatsman={handleNextBatsman}
                onNextBowler={handleNextBowler}
                onUndo={handleUndo}
                onComplete={handleCompleteInnings}
                onRefresh={handleRefresh}
                submitting={submitting}
                needsRefresh={scoringActionsBlocked}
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

              <h2>
                {match.status === "COMPLETED"
                  ? "Match Completed"
                  : "Scoring Unavailable"}
              </h2>

              <p>
                {match.status === "COMPLETED"
                  ? "The match result has been finalized. No further scoring or undo operations are available."
                  : "This match is not available for scoring."}
              </p>

              <Link to={`/matches/${matchId}`} className="btn btn--secondary">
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

  return <ScorerMatchContent key={matchId} matchId={matchId} />;
}

export default ScorerMatchPage;
