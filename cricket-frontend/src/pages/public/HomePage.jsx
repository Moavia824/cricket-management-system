import { usePublicDashboard } from "../../hooks/usePublicLiveData";

import LiveRefreshStatus from "../../components/common/LiveRefreshStatus";

import Button from "../../components/common/Button";
import EmptyState from "../../components/common/EmptyState";
import Loader from "../../components/common/Loader";
import ErrorState from "../../components/common/ErrorState";
import TournamentCard from "../../components/dashboard/TournamentCard";

import MatchCard from "../../components/dashboard/MatchCard";

import "./HomePage.css";

function MatchSection({ title, matches, emptyMessage }) {
  return (
    <section className="dashboard-section">
      <h2>{title}</h2>

      {matches.length === 0 ? (
        <EmptyState
          title={emptyMessage}
          message="Check back later for updates."
        />
      ) : (
        <div className="dashboard-grid">
          {matches.map((match) => (
            <MatchCard key={match._id} match={match} />
          ))}
        </div>
      )}
    </section>
  );
}

function HomePage() {
  const {
    dashboard,
    loading,
    refreshing,
    error,
    staleError,
    lastUpdated,
    polling,
    refresh,
  } = usePublicDashboard();

  return (
    <div className="public-dashboard">
      <header className="dashboard-heading">
        <h1>Cricket Dashboard</h1>

        <Button
          variant="secondary"
          onClick={refresh}
          disabled={loading || refreshing}
        >
          {refreshing ? "Refreshing..." : "Refresh"}
        </Button>
      </header>

      <LiveRefreshStatus
        lastUpdated={lastUpdated}
        polling={polling}
        refreshing={refreshing}
        staleError={staleError}
      />

      {loading ? (
        <Loader message="Fetching cricket dashboard..." />
      ) : error ? (
        <ErrorState message={error} onRetry={refresh} />
      ) : dashboard ? (
        <>
          <MatchSection
            title="Live Matches"
            matches={dashboard.liveMatches}
            emptyMessage="No live matches"
          />

          <MatchSection
            title="Upcoming Matches"
            matches={dashboard.upcomingMatches}
            emptyMessage="No upcoming matches"
          />

          <MatchSection
            title="Recent Results"
            matches={dashboard.recentResults}
            emptyMessage="No recent results"
          />
          <section className="dashboard-section">
            <h2>Active Tournaments</h2>

            {dashboard.activeTournaments.length === 0 ? (
              <EmptyState
                title="No active tournaments"
                message="New tournaments will appear here."
              />
            ) : (
              <div className="dashboard-grid">
                {dashboard.activeTournaments.map((tournament) => (
                  <TournamentCard
                    key={tournament._id}
                    tournament={tournament}
                  />
                ))}
              </div>
            )}
          </section>
        </>
      ) : null}
    </div>
  );
}

export default HomePage;
