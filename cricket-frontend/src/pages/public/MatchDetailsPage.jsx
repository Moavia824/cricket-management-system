import { Link, useParams } from "react-router-dom";
import { ArrowLeft } from "lucide-react";

import { usePublicMatchScorecard } from "../../hooks/usePublicLiveData";

import LiveRefreshStatus from "../../components/common/LiveRefreshStatus";

import Button from "../../components/common/Button";
import Card from "../../components/common/Card";
import Loader from "../../components/common/Loader";
import ErrorState from "../../components/common/ErrorState";
import EmptyState from "../../components/common/EmptyState";
import StatusBadge from "../../components/common/StatusBadge";

import MatchSummary from "../../components/matches/MatchSummary";
import InningsScorecard from "../../components/matches/InningsScorecard";

import { formatScore } from "../../utils/cricketFormatters";

import "./MatchDetailsPage.css";

function MatchDetailsContent({ matchId }) {
  const {
    scorecard,
    loading,
    refreshing,
    error,
    staleError,
    lastUpdated,
    polling,
    refresh,
  } = usePublicMatchScorecard(matchId);
  return (
    <div className="match-details-page">
      {/* Navigation */}

      <div className="match-details-navigation">
        <Link to="/matches" className="match-back-link">
          <ArrowLeft size={18} aria-hidden="true" />
          All Matches
        </Link>

        <Button
          variant="secondary"
          onClick={refresh}
          disabled={loading || refreshing}
        >
          {refreshing ? "Refreshing..." : "Refresh"}
        </Button>
      </div>

      <LiveRefreshStatus
        lastUpdated={lastUpdated}
        polling={polling}
        refreshing={refreshing}
        staleError={staleError}
      />

      {/* Loading and Error States */}

      {loading ? (
        <Loader message="Fetching match scorecard..." />
      ) : error ? (
        <ErrorState message={error} onRetry={refresh} />
      ) : scorecard ? (
        <>
          <h1>Match Centre</h1>

          {/* Match Summary */}

          <MatchSummary match={scorecard.match} innings={scorecard.innings} />

          {/* Innings Summary */}

          <section className="innings-section">
            <h2>Innings Summary</h2>

            {scorecard.innings.length === 0 ? (
              <EmptyState
                title="No innings available"
                message="Innings data will appear when the match begins."
              />
            ) : (
              <div className="innings-grid">
                {scorecard.innings.map((innings) => (
                  <Card
                    key={innings.inningsId}
                    className="innings-summary-card"
                  >
                    <div className="innings-card-header">
                      <span>Innings {innings.inningsNumber}</span>

                      <StatusBadge status={innings.status} />
                    </div>

                    <h3>{innings.battingTeam?.name}</h3>

                    <strong className="innings-score">
                      {formatScore(innings)}
                    </strong>

                    <p>
                      {innings.overs} / {innings.oversLimit} overs
                    </p>

                    {innings.target != null && (
                      <p>Target: {innings.target} runs</p>
                    )}
                  </Card>
                ))}
              </div>
            )}
          </section>

          {/* Interactive Innings Scorecard */}

          <InningsScorecard innings={scorecard.innings} />
        </>
      ) : null}
    </div>
  );
}

function MatchDetailsPage() {
  const { matchId } = useParams();

  return <MatchDetailsContent key={matchId} matchId={matchId} />;
}

export default MatchDetailsPage;
