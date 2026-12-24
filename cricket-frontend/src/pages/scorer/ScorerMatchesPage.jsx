import { useState } from 'react';
import { Link } from 'react-router-dom';
import { Search, ArrowRight } from 'lucide-react';

import useMatches from '../../hooks/useMatches';

import Button from '../../components/common/Button';
import StatCard from '../../components/common/StatCard';
import Loader from '../../components/common/Loader';
import ErrorState from '../../components/common/ErrorState';
import EmptyState from '../../components/common/EmptyState';

import ScorerMatchCard from '../../components/scorer/ScorerMatchCard';

import './ScorerMatchesPage.css';

const statusFilters = [
  { label: 'All', value: 'ALL' },
  { label: 'Live', value: 'LIVE' },
  { label: 'Scheduled', value: 'SCHEDULED' },
];

function MatchSection({
  title,
  matches,
  emptyMessage,
}) {
  return (
    <section className="scorer-match-section">
      <h2>{title}</h2>

      {matches.length === 0 ? (
        <EmptyState
          title="No matches available"
          message={emptyMessage}
        />
      ) : (
        <div className="scorer-matches-grid">
          {matches.map((match) => (
            <ScorerMatchCard
              key={match._id}
              match={match}
            />
          ))}
        </div>
      )}
    </section>
  );
}

function ScorerMatchesPage({ dashboard = false }) {
  const {
    matches,
    loading,
    error,
    refresh,
  } = useMatches();

  const [status, setStatus] = useState('ALL');
  const [search, setSearch] = useState('');

  const liveMatches = matches.filter(
    (match) => match.status === 'LIVE'
  );

  const scheduledMatches = matches.filter(
    (match) => match.status === 'SCHEDULED'
  );

  const activeMatches = [
    ...liveMatches,
    ...scheduledMatches,
  ];

  const lineupPendingCount = activeMatches.filter(
    (match) =>
      match.teamAPlayers?.length !== 11 ||
      match.teamBPlayers?.length !== 11
  ).length;

  const searchTerm = search.trim().toLowerCase();

  const filteredMatches = activeMatches.filter((match) => {
    const matchesStatus =
      status === 'ALL' ||
      match.status === status;

    const searchableText = [
      match.teamA?.name,
      match.teamA?.shortName,
      match.teamB?.name,
      match.teamB?.shortName,
      match.tournament?.name,
    ]
      .filter(Boolean)
      .join(' ')
      .toLowerCase();

    return (
      matchesStatus &&
      searchableText.includes(searchTerm)
    );
  });

  const resetFilters = () => {
    setStatus('ALL');
    setSearch('');
  };

  return (
    <div className="scorer-matches-page">
      <header className="scorer-page-heading">
        <div>
          <h1>
            {dashboard
              ? 'Scorer Dashboard'
              : 'Select Match'}
          </h1>

          <p>
            {dashboard
              ? 'View active matches and scoring availability.'
              : 'Select a scheduled or live match to continue.'}
          </p>
        </div>

        <Button
          variant="secondary"
          onClick={refresh}
          disabled={loading}
        >
          Refresh
        </Button>
      </header>

      {loading ? (
        <Loader message="Fetching scorer matches..." />
      ) : error ? (
        <ErrorState
          message={error}
          onRetry={refresh}
        />
      ) : dashboard ? (
        <>
          <div className="scorer-stat-grid">
            <StatCard
              label="Live Matches"
              value={liveMatches.length}
              highlight={liveMatches.length > 0}
            />

            <StatCard
              label="Scheduled Matches"
              value={scheduledMatches.length}
            />

            <StatCard
              label="Playing XI Pending"
              value={lineupPendingCount}
            />
          </div>

          <MatchSection
            title="Live Matches"
            matches={liveMatches.slice(0, 3)}
            emptyMessage="There are no live matches."
          />

          <MatchSection
            title="Scheduled Matches"
            matches={scheduledMatches.slice(0, 3)}
            emptyMessage="There are no scheduled matches."
          />

          <div className="scorer-view-all">
            <Link
              to="/scorer/matches"
              className="btn btn--primary"
            >
              View All Scorer Matches

              <ArrowRight
                size={18}
                aria-hidden="true"
              />
            </Link>
          </div>
        </>
      ) : (
        <>
          <div className="scorer-match-filters">
            <div className="scorer-match-search">
              <Search size={20} aria-hidden="true" />

              <input
                type="search"
                aria-label="Search scorer matches"
                placeholder="Search teams or tournaments..."
                value={search}
                onChange={(event) =>
                  setSearch(event.target.value)
                }
              />
            </div>

            <div
              className="scorer-status-filters"
              role="group"
              aria-label="Match status filters"
            >
              {statusFilters.map((filter) => (
                <Button
                  key={filter.value}
                  variant={
                    status === filter.value
                      ? 'primary'
                      : 'secondary'
                  }
                  aria-pressed={status === filter.value}
                  onClick={() => setStatus(filter.value)}
                >
                  {filter.label}
                </Button>
              ))}
            </div>
          </div>

          <p
            className="scorer-match-count"
            role="status"
          >
            Showing {filteredMatches.length} of{' '}
            {activeMatches.length} matches
          </p>

          <MatchSection
            title="Available Matches"
            matches={filteredMatches}
            emptyMessage="No matches match your search or filters."
          />

          {filteredMatches.length === 0 && (
            <Button
              variant="secondary"
              onClick={resetFilters}
            >
              Reset Filters
            </Button>
          )}
        </>
      )}
    </div>
  );
}

export default ScorerMatchesPage;