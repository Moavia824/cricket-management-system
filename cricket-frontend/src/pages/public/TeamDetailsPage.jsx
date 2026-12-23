import { Link, useParams } from 'react-router-dom';
import { ArrowLeft } from 'lucide-react';

import useTeamDetails from '../../hooks/useTeamDetails';

import Card from '../../components/common/Card';
import Button from '../../components/common/Button';
import Loader from '../../components/common/Loader';
import ErrorState from '../../components/common/ErrorState';
import EmptyState from '../../components/common/EmptyState';

import MatchCard from '../../components/dashboard/MatchCard';
import PlayerCard from '../../components/players/PlayerCard';

import { formatPlayerRole } from '../../utils/cricketFormatters';

import './TeamDetailsPage.css';

const playerRoles = [
  'BATSMAN',
  'BOWLER',
  'ALL_ROUNDER',
  'WICKET_KEEPER',
];

function TeamMatchSection({ title, matches }) {
  return (
    <section className="team-details-section">
      <h2>{title}</h2>

      {matches.length === 0 ? (
        <EmptyState
          title="No matches available"
          message="Match records will appear here."
        />
      ) : (
        <div className="team-details-grid">
          {matches.map((match) => (
            <MatchCard
              key={match._id}
              match={match}
              showScores={false}
            />
          ))}
        </div>
      )}
    </section>
  );
}

function TeamOverview({ data }) {
  const { team, players, matches } = data;

  const completedMatches = matches.filter(
    (match) => match.status === 'COMPLETED'
  );

  const liveMatches = matches.filter(
    (match) => match.status === 'LIVE'
  );

  const scheduledMatches = matches.filter(
    (match) => match.status === 'SCHEDULED'
  );

  const abandonedMatches = matches.filter(
    (match) => match.status === 'ABANDONED'
  );

  const wins = completedMatches.filter(
    (match) =>
      match.result?.type === 'WIN' &&
      match.result.winnerTeam?._id === team._id
  ).length;

  const losses = completedMatches.filter(
    (match) =>
      match.result?.type === 'WIN' &&
      match.result.winnerTeam?._id &&
      match.result.winnerTeam._id !== team._id
  ).length;

  const ties = completedMatches.filter(
    (match) => match.result?.type === 'TIE'
  ).length;

  const statistics = [
    { label: 'Players', value: players.length },
    { label: 'Total Matches', value: matches.length },
    { label: 'Wins', value: wins },
    { label: 'Losses', value: losses },
    { label: 'Ties', value: ties },
    { label: 'Abandoned', value: abandonedMatches.length },
  ];

  return (
    <>
      {/* Team Header */}

      <Card className="team-overview-header">
        <div className="team-profile-avatar">
          {team.shortName}
        </div>

        <div>
          <h1>{team.name}</h1>

          {team.tournament?._id && (
            <Link
              to={`/tournaments/${team.tournament._id}`}
              className="team-tournament-link"
            >
              {team.tournament.name}
            </Link>
          )}

          <p className="team-format">
            {team.tournament?.format || 'Format unavailable'}
          </p>
        </div>
      </Card>

      {/* Team Statistics */}

      <section className="team-details-section">
        <h2>Team Overview</h2>

        <div className="team-statistics-grid">
          {statistics.map((statistic) => (
            <Card key={statistic.label}>
              <div className="team-statistic">
                <strong>{statistic.value}</strong>
                <span>{statistic.label}</span>
              </div>
            </Card>
          ))}
        </div>
      </section>

      {/* Squad */}

      <section className="team-details-section">
        <h2>Squad ({players.length})</h2>

        {players.length === 0 ? (
          <EmptyState
            title="No players registered"
            message="Team squad will appear here."
          />
        ) : (
          playerRoles.map((role) => {
            const rolePlayers = players.filter(
              (player) => player.role === role
            );

            if (rolePlayers.length === 0) return null;

            return (
              <section
                key={role}
                className="team-role-group"
              >
                <h3>
                  {formatPlayerRole(role)} ({rolePlayers.length})
                </h3>

                <div className="team-details-grid">
                  {rolePlayers.map((player) => (
                    <PlayerCard
                      key={player._id}
                      player={player}
                      showTeam={false}
                    />
                  ))}
                </div>
              </section>
            );
          })
        )}
      </section>

      {/* Matches */}

      <TeamMatchSection
        title="Live Matches"
        matches={liveMatches}
      />

      <TeamMatchSection
        title="Scheduled Fixtures"
        matches={scheduledMatches}
      />

      <TeamMatchSection
        title="Match Results"
        matches={[...completedMatches, ...abandonedMatches]}
      />
    </>
  );
}

function TeamDetailsContent({ teamId }) {
  const { data, loading, error, refresh } =
    useTeamDetails(teamId);

  return (
    <div className="team-details-page">
      <header className="team-details-navigation">
        <Link to="/teams" className="team-back-link">
          <ArrowLeft size={18} aria-hidden="true" />
          All Teams
        </Link>

        <Button
          variant="secondary"
          onClick={refresh}
          disabled={loading}
        >
          Refresh
        </Button>
      </header>

      {loading ? (
        <Loader message="Fetching team profile..." />
      ) : error ? (
        <ErrorState
          message={error}
          onRetry={refresh}
        />
      ) : data ? (
        <TeamOverview data={data} />
      ) : null}
    </div>
  );
}

function TeamDetailsPage() {
  const { teamId } = useParams();

  return (
    <TeamDetailsContent
      key={teamId}
      teamId={teamId}
    />
  );
}

export default TeamDetailsPage;