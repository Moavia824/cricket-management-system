import { Link } from 'react-router-dom';

import {
  Trophy,
  Shield,
  Users,
  CalendarDays,
  ChevronRight,
} from 'lucide-react';

import useAdminDashboard from '../../hooks/useAdminDashboard';

import Button from '../../components/common/Button';
import Card from '../../components/common/Card';
import StatCard from '../../components/common/StatCard';
import Loader from '../../components/common/Loader';
import ErrorState from '../../components/common/ErrorState';
import EmptyState from '../../components/common/EmptyState';
import StatusBadge from '../../components/common/StatusBadge';

import {
  formatMatchDate,
} from '../../utils/cricketFormatters';

import './AdminDashboardPage.css';

const managementLinks = [
  {
    label: 'Manage Tournaments',
    path: '/admin/tournaments',
    icon: Trophy,
  },
  {
    label: 'Manage Teams',
    path: '/admin/teams',
    icon: Shield,
  },
  {
    label: 'Manage Players',
    path: '/admin/players',
    icon: Users,
  },
  {
    label: 'Manage Matches',
    path: '/admin/matches',
    icon: CalendarDays,
  },
];

function StatusOverview({ title, items }) {
  return (
    <Card className="admin-overview-card">
      <h2>{title}</h2>

      <div className="admin-status-list">
        {items.map(({ status, count }) => (
          <div key={status} className="admin-status-row">
            <StatusBadge status={status} />

            <strong>{count}</strong>
          </div>
        ))}
      </div>
    </Card>
  );
}

function DashboardContent({ data }) {
  const {
    tournaments,
    teams,
    players,
    matches,
  } = data;

  const tournamentStatuses = [
    'UPCOMING',
    'LIVE',
    'COMPLETED',
    'CANCELLED',
  ].map((status) => ({
    status,
    count: tournaments.filter(
      (tournament) => tournament.status === status
    ).length,
  }));

  const matchStatuses = [
    'SCHEDULED',
    'LIVE',
    'COMPLETED',
    'ABANDONED',
  ].map((status) => ({
    status,
    count: matches.filter(
      (match) => match.status === status
    ).length,
  }));

  const recentMatches = [...matches]
    .sort(
      (a, b) =>
        new Date(b.createdAt).getTime() -
        new Date(a.createdAt).getTime()
    )
    .slice(0, 5);

  return (
    <>
      {/* Statistics */}

      <section className="admin-dashboard-section">
        <h2>Overview</h2>

        <div className="admin-stat-grid">
          <StatCard
            label="Total Tournaments"
            value={tournaments.length}
            highlight
          />

          <StatCard
            label="Total Teams"
            value={teams.length}
          />

          <StatCard
            label="Total Players"
            value={players.length}
          />

          <StatCard
            label="Total Matches"
            value={matches.length}
          />
        </div>
      </section>

      {/* Status Breakdown */}

      <div className="admin-breakdown-grid">
        <StatusOverview
          title="Tournament Overview"
          items={tournamentStatuses}
        />

        <StatusOverview
          title="Match Overview"
          items={matchStatuses}
        />
      </div>

      {/* Management Links */}

      <section className="admin-dashboard-section">
        <h2>Management</h2>

        <div className="admin-management-grid">
          {managementLinks.map(
            ({ label, path, icon: Icon }) => (
              <Link
                key={path}
                to={path}
                className="admin-management-link"
              >
                <Icon size={22} aria-hidden="true" />

                <span>{label}</span>

                <ChevronRight
                  size={18}
                  aria-hidden="true"
                />
              </Link>
            )
          )}
        </div>
      </section>

      {/* Recently Added Matches */}

      <section className="admin-dashboard-section">
        <h2>Recently Added Matches</h2>

        {recentMatches.length === 0 ? (
          <EmptyState
            title="No matches available"
            message="Scheduled matches will appear here."
          />
        ) : (
          <Card className="admin-recent-matches">
            {recentMatches.map((match) => (
              <div
                key={match._id}
                className="admin-recent-match"
              >
                <div className="admin-match-information">
                  <strong>
                    {match.teamA?.name || 'Unknown team'}
                    {' vs '}
                    {match.teamB?.name || 'Unknown team'}
                  </strong>

                  <span>
                    {match.tournament?.name || 'Tournament'}
                  </span>

                  <span>
                    {formatMatchDate(match.matchDate)}
                  </span>
                </div>

                <StatusBadge status={match.status} />

                <Link
                  to={`/matches/${match._id}`}
                  className="btn btn--secondary"
                >
                  View Match
                </Link>
              </div>
            ))}
          </Card>
        )}
      </section>
    </>
  );
}

function AdminDashboardPage() {
  const {
    data,
    loading,
    error,
    refresh,
  } = useAdminDashboard();

  return (
    <div className="admin-dashboard-page">
      <header className="admin-dashboard-heading">
        <h1>Admin Dashboard</h1>

        <Button
          variant="secondary"
          onClick={refresh}
          disabled={loading}
        >
          Refresh
        </Button>
      </header>

      {loading ? (
        <Loader message="Fetching dashboard statistics..." />
      ) : error ? (
        <ErrorState
          message={error}
          onRetry={refresh}
        />
      ) : data ? (
        <DashboardContent data={data} />
      ) : null}
    </div>
  );
}

export default AdminDashboardPage;