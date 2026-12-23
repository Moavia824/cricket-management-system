import { useState } from 'react';
import { Search } from 'lucide-react';

import useTeams from '../../hooks/useTeams';

import Button from '../../components/common/Button';
import Loader from '../../components/common/Loader';
import ErrorState from '../../components/common/ErrorState';
import EmptyState from '../../components/common/EmptyState';

import TeamCard from '../../components/teams/TeamCard';

import './TeamsPage.css';

function TeamsPage() {
  const { teams, loading, error, refresh } = useTeams();

  const [search, setSearch] = useState('');
  const [tournamentId, setTournamentId] = useState('ALL');

  const tournaments = [
    ...new Map(
      teams
        .filter((team) => team.tournament?._id)
        .map((team) => [
          team.tournament._id,
          team.tournament,
        ])
    ).values(),
  ];

  const searchTerm = search.trim().toLowerCase();

  const filteredTeams = teams.filter((team) => {
    const matchesTournament =
      tournamentId === 'ALL' ||
      team.tournament?._id === tournamentId;

    const searchableText = [
      team.name,
      team.shortName,
      team.tournament?.name,
    ]
      .filter(Boolean)
      .join(' ')
      .toLowerCase();

    return (
      matchesTournament &&
      searchableText.includes(searchTerm)
    );
  });

  const resetFilters = () => {
    setSearch('');
    setTournamentId('ALL');
  };

  return (
    <div className="teams-page">
      <header className="teams-heading">
        <h1>Teams</h1>

        <Button
          variant="secondary"
          onClick={refresh}
          disabled={loading}
        >
          Refresh
        </Button>
      </header>

      {loading ? (
        <Loader message="Fetching teams..." />
      ) : error ? (
        <ErrorState message={error} onRetry={refresh} />
      ) : (
        <>
          <div className="teams-filters">
            <div className="teams-search">
              <Search size={20} aria-hidden="true" />

              <input
                type="search"
                aria-label="Search teams"
                placeholder="Search teams..."
                value={search}
                onChange={(event) =>
                  setSearch(event.target.value)
                }
              />
            </div>

            <div className="teams-tournament-filter">
              <label htmlFor="teams-tournament-filter">
                Tournament
              </label>

              <select
                id="teams-tournament-filter"
                value={tournamentId}
                onChange={(event) =>
                  setTournamentId(event.target.value)
                }
              >
                <option value="ALL">All Tournaments</option>

                {tournaments.map((tournament) => (
                  <option
                    key={tournament._id}
                    value={tournament._id}
                  >
                    {tournament.name}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <p className="teams-count" role="status">
            Showing {filteredTeams.length} of{' '}
            {teams.length} teams
          </p>

          {filteredTeams.length === 0 ? (
            <div>
              <EmptyState
                title="No teams found"
                message="Try changing your search or tournament filter."
              />

              <div className="teams-reset">
                <Button
                  variant="secondary"
                  onClick={resetFilters}
                >
                  Reset Filters
                </Button>
              </div>
            </div>
          ) : (
            <div className="teams-grid">
              {filteredTeams.map((team) => (
                <TeamCard
                  key={team._id}
                  team={team}
                />
              ))}
            </div>
          )}
        </>
      )}
    </div>
  );
}

export default TeamsPage;