import { useState } from 'react';
import { Search } from 'lucide-react';

import usePlayers from '../../hooks/usePlayers';

import Button from '../../components/common/Button';
import Loader from '../../components/common/Loader';
import ErrorState from '../../components/common/ErrorState';
import EmptyState from '../../components/common/EmptyState';

import PlayerCard from '../../components/players/PlayerCard';

import { formatPlayerRole } from '../../utils/cricketFormatters';

import './PlayersPage.css';

const roleFilters = [
  { label: 'All', value: 'ALL' },
  { label: 'Batsman', value: 'BATSMAN' },
  { label: 'Bowler', value: 'BOWLER' },
  { label: 'All-Rounder', value: 'ALL_ROUNDER' },
  { label: 'Wicket Keeper', value: 'WICKET_KEEPER' },
];

function PlayersPage() {
  const { players, loading, error, refresh } = usePlayers();

  const [search, setSearch] = useState('');
  const [role, setRole] = useState('ALL');
  const [tournamentId, setTournamentId] = useState('ALL');
  const [teamId, setTeamId] = useState('ALL');

  const teams = [
    ...new Map(
      players
        .filter((player) => player.team?._id)
        .map((player) => [
          player.team._id,
          player.team,
        ])
    ).values(),
  ];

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

  const availableTeams = teams.filter(
    (team) =>
      tournamentId === 'ALL' ||
      team.tournament?._id === tournamentId
  );

  const searchTerm = search.trim().toLowerCase();

  const filteredPlayers = players.filter((player) => {
    const matchesRole =
      role === 'ALL' || player.role === role;

    const matchesTeam =
      teamId === 'ALL' ||
      player.team?._id === teamId;

    const matchesTournament =
      tournamentId === 'ALL' ||
      player.team?.tournament?._id === tournamentId;

    const searchableText = [
      player.name,
      player.team?.name,
      player.team?.shortName,
      player.team?.tournament?.name,
      formatPlayerRole(player.role),
    ]
      .filter(Boolean)
      .join(' ')
      .toLowerCase();

    return (
      matchesRole &&
      matchesTeam &&
      matchesTournament &&
      searchableText.includes(searchTerm)
    );
  });

  const handleTournamentChange = (event) => {
    setTournamentId(event.target.value);

    // Reset the team filter when tournament changes.
    setTeamId('ALL');
  };

  const resetFilters = () => {
    setSearch('');
    setRole('ALL');
    setTournamentId('ALL');
    setTeamId('ALL');
  };

  return (
    <div className="players-page">

      {/* Page Header */}

      <header className="players-heading">
        <h1>Players</h1>

        <Button
          variant="secondary"
          onClick={refresh}
          disabled={loading}
        >
          Refresh
        </Button>
      </header>

      {/* Player Directory */}

      {loading ? (
        <Loader message="Fetching players..." />
      ) : error ? (
        <ErrorState
          message={error}
          onRetry={refresh}
        />
      ) : (
        <>
          <div className="players-filters">

            {/* Search */}

            <div className="players-search">
              <Search size={20} aria-hidden="true" />

              <input
                type="search"
                aria-label="Search players"
                placeholder="Search players, teams or roles..."
                value={search}
                onChange={(event) =>
                  setSearch(event.target.value)
                }
              />
            </div>

            {/* Role Filters */}

            <div className="player-role-filters">
              {roleFilters.map((filter) => (
                <Button
                  key={filter.value}
                  variant={
                    role === filter.value
                      ? 'primary'
                      : 'secondary'
                  }
                  aria-pressed={role === filter.value}
                  onClick={() => setRole(filter.value)}
                >
                  {filter.label}
                </Button>
              ))}
            </div>

            {/* Tournament and Team Filters */}

            <div className="player-select-filters">
              <div className="player-select-field">
                <label htmlFor="player-tournament-filter">
                  Tournament
                </label>

                <select
                  id="player-tournament-filter"
                  value={tournamentId}
                  onChange={handleTournamentChange}
                >
                  <option value="ALL">
                    All Tournaments
                  </option>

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

              <div className="player-select-field">
                <label htmlFor="player-team-filter">
                  Team
                </label>

                <select
                  id="player-team-filter"
                  value={teamId}
                  onChange={(event) =>
                    setTeamId(event.target.value)
                  }
                >
                  <option value="ALL">All Teams</option>

                  {availableTeams.map((team) => (
                    <option
                      key={team._id}
                      value={team._id}
                    >
                      {team.name}
                      {team.tournament?.name
                        ? ` (${team.tournament.name})`
                        : ''}
                    </option>
                  ))}
                </select>
              </div>
            </div>
          </div>

          {/* Filtered Results */}

          <p className="players-count" role="status">
            Showing {filteredPlayers.length} of{' '}
            {players.length} players
          </p>

          {filteredPlayers.length === 0 ? (
            <div>
              <EmptyState
                title="No players found"
                message="Try changing your search or filters."
              />

              <div className="players-reset">
                <Button
                  variant="secondary"
                  onClick={resetFilters}
                >
                  Reset Filters
                </Button>
              </div>
            </div>
          ) : (
            <div className="players-grid">
              {filteredPlayers.map((player) => (
                <PlayerCard
                  key={player._id}
                  player={player}
                />
              ))}
            </div>
          )}
        </>
      )}
    </div>
  );
}

export default PlayersPage;