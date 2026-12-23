import { useState } from 'react';
import { Search } from 'lucide-react';

import useTournaments from '../../hooks/useTournaments';

import Button from '../../components/common/Button';
import Loader from '../../components/common/Loader';
import ErrorState from '../../components/common/ErrorState';
import EmptyState from '../../components/common/EmptyState';
import TournamentCard from '../../components/dashboard/TournamentCard';

import './TournamentsPage.css';

const statusFilters = [
  { label: 'All', value: 'ALL' },
  { label: 'Live', value: 'LIVE' },
  { label: 'Upcoming', value: 'UPCOMING' },
  { label: 'Completed', value: 'COMPLETED' },
  { label: 'Cancelled', value: 'CANCELLED' },
];

function TournamentsPage() {
  const {
    tournaments,
    loading,
    error,
    refresh,
  } = useTournaments();

  const [status, setStatus] = useState('ALL');
  const [search, setSearch] = useState('');

  const searchTerm = search.trim().toLowerCase();

  const filteredTournaments = tournaments.filter(
    (tournament) => {
      const matchesStatus =
        status === 'ALL' ||
        tournament.status === status;

      const searchableText = [
        tournament.name,
        tournament.format,
      ]
        .filter(Boolean)
        .join(' ')
        .toLowerCase();

      return (
        matchesStatus &&
        searchableText.includes(searchTerm)
      );
    }
  );

  const resetFilters = () => {
    setStatus('ALL');
    setSearch('');
  };

  return (
    <div className="tournaments-page">
      <header className="tournaments-heading">
        <h1>Tournaments</h1>

        <Button
          variant="secondary"
          onClick={refresh}
          disabled={loading}
        >
          Refresh
        </Button>
      </header>

      {loading ? (
        <Loader message="Fetching tournaments..." />
      ) : error ? (
        <ErrorState
          message={error}
          onRetry={refresh}
        />
      ) : (
        <>
          <div className="tournaments-filters">
            <div className="tournament-search">
              <Search size={20} aria-hidden="true" />

              <input
                type="search"
                aria-label="Search tournaments"
                placeholder="Search tournaments..."
                value={search}
                onChange={(event) =>
                  setSearch(event.target.value)
                }
              />
            </div>

            <div className="tournament-status-filters">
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

          <p className="tournaments-count" role="status">
            Showing {filteredTournaments.length} of{' '}
            {tournaments.length} tournaments
          </p>

          {filteredTournaments.length === 0 ? (
            <div>
              <EmptyState
                title="No tournaments found"
                message="Try changing your search or filters."
              />

              <div className="tournament-reset">
                <Button
                  variant="secondary"
                  onClick={resetFilters}
                >
                  Reset Filters
                </Button>
              </div>
            </div>
          ) : (
            <div className="tournaments-grid">
              {filteredTournaments.map((tournament) => (
                <TournamentCard
                  key={tournament._id}
                  tournament={tournament}
                />
              ))}
            </div>
          )}
        </>
      )}
    </div>
  );
}

export default TournamentsPage;