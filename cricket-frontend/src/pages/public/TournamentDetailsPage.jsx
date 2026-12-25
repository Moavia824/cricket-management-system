import { Link, useParams } from "react-router-dom";
import { ArrowLeft, Trophy, CalendarDays } from "lucide-react";
import PointsTable from "../../components/tournaments/PointsTable";
import { usePublicTournamentDetails } from "../../hooks/usePublicLiveData";

import LiveRefreshStatus from "../../components/common/LiveRefreshStatus";
import TournamentLeaderboards from "../../components/tournaments/TournamentLeaderboards";
import TeamCard from "../../components/teams/TeamCard";
import Card from "../../components/common/Card";
import Button from "../../components/common/Button";
import StatusBadge from "../../components/common/StatusBadge";
import Loader from "../../components/common/Loader";
import ErrorState from "../../components/common/ErrorState";
import EmptyState from "../../components/common/EmptyState";

import MatchCard from "../../components/dashboard/MatchCard";

import { formatTournamentDate } from "../../utils/cricketFormatters";

import "./TournamentDetailsPage.css";

function MatchGroup({ title, matches }) {
  return (
    <section className="tournament-section">
      <h2>{title}</h2>

      {matches.length === 0 ? (
        <EmptyState
          title="No matches available"
          message="Matches will appear here when available."
        />
      ) : (
        <div className="tournament-details-grid">
          {matches.map((match) => (
            <MatchCard key={match._id} match={match} showScores={false} />
          ))}
        </div>
      )}
    </section>
  );
}

function TournamentDetailsContent({ tournamentId }) {
  const {
    data,
    loading,
    refreshing,
    error,
    staleError,
    lastUpdated,
    polling,
    refreshVersion,
    refresh,
  } = usePublicTournamentDetails(tournamentId);

  return (
    <div className="tournament-details-page">
      <div className="tournament-detail-navigation">
        <Link to="/tournaments" className="tournament-back">
          <ArrowLeft size={18} aria-hidden="true" />
          All Tournaments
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

      {loading ? (
        <Loader message="Fetching tournament details..." />
      ) : error ? (
        <ErrorState message={error} onRetry={refresh} />
      ) : data ? (
        <TournamentOverview data={data} refreshVersion={refreshVersion} />
      ) : null}
    </div>
  );
}

function TournamentOverview({ data, refreshVersion }) {
  const { tournament, teams, matches } = data;

  const liveMatches = matches.filter((match) => match.status === "LIVE");

  const scheduledMatches = matches.filter(
    (match) => match.status === "SCHEDULED",
  );

  const completedMatches = matches.filter(
    (match) => match.status === "COMPLETED",
  );

  const abandonedMatches = matches.filter(
    (match) => match.status === "ABANDONED",
  );

  const finishedMatchSignature = matches
    .filter(
      (match) => match.status === "COMPLETED" || match.status === "ABANDONED",
    )
    .map((match) => `${match._id}:${match.status}`)
    .sort()
    .join(",");

  const teamSignature = teams
    .map((team) => team._id)
    .sort()
    .join(",");

  const analyticsKey = [
    tournament._id,
    refreshVersion,
    finishedMatchSignature,
    teamSignature,
  ].join(":");

  const statistics = [
    { label: "Teams", value: teams.length },
    { label: "Total Matches", value: matches.length },
    { label: "Live", value: liveMatches.length },
    { label: "Scheduled", value: scheduledMatches.length },
    { label: "Completed", value: completedMatches.length },
    { label: "Abandoned", value: abandonedMatches.length },
  ];

  return (
    <>
      <Card className="tournament-overview">
        <div className="tournament-overview-header">
          <div className="tournament-overview-icon">
            <Trophy size={32} aria-hidden="true" />
          </div>

          <StatusBadge status={tournament.status} />
        </div>

        <h1>{tournament.name}</h1>

        <p>
          {tournament.format} · {tournament.overs} overs
        </p>

        <div className="tournament-date">
          <CalendarDays size={18} aria-hidden="true" />

          {formatTournamentDate(tournament.startDate)}
          {" – "}
          {formatTournamentDate(tournament.endDate)}
        </div>
      </Card>

      <section className="tournament-section">
        <h2>Tournament Overview</h2>

        <div className="tournament-overview-stats">
          {statistics.map((statistic) => (
            <Card key={statistic.label}>
              <div className="overview-stat">
                <strong>{statistic.value}</strong>
                <span>{statistic.label}</span>
              </div>
            </Card>
          ))}
        </div>
      </section>

      <section className="tournament-section">
        <h2>Registered Teams</h2>

        {teams.length === 0 ? (
          <EmptyState
            title="No registered teams"
            message="Registered teams will appear here."
          />
        ) : (
          <div className="tournament-details-grid">
            {teams.map((team) => (
              <TeamCard key={team._id} team={team} />
            ))}
          </div>
        )}
      </section>
      <PointsTable
        key={`points-${analyticsKey}`}
        tournamentId={tournament._id}
      />

      <TournamentLeaderboards
        key={`leaderboards-${analyticsKey}`}
        tournamentId={tournament._id}
      />

      <MatchGroup title="Live Matches" matches={liveMatches} />

      <MatchGroup title="Scheduled Fixtures" matches={scheduledMatches} />

      <MatchGroup
        title="Results"
        matches={[...completedMatches, ...abandonedMatches]}
      />
    </>
  );
}

function TournamentDetailsPage() {
  const { tournamentId } = useParams();

  return (
    <TournamentDetailsContent key={tournamentId} tournamentId={tournamentId} />
  );
}

export default TournamentDetailsPage;
