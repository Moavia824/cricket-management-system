import { useState } from 'react';
import { Link } from 'react-router-dom';

import { Plus, Search } from 'lucide-react';

import usePlayers from '../../hooks/usePlayers';
import useTournaments from '../../hooks/useTournaments';

import {
  createPlayer,
  updatePlayer,
  deletePlayer,
} from '../../api/playerApi';

import PlayerForm from '../../components/admin/PlayerForm';

import Button from '../../components/common/Button';
import Card from '../../components/common/Card';
import Loader from '../../components/common/Loader';
import ErrorState from '../../components/common/ErrorState';
import EmptyState from '../../components/common/EmptyState';

import {
  PLAYER_ROLES,
  formatPlayerRole,
} from '../../utils/cricketFormatters';

import '../../styles/adminManagement.css';

function getErrorMessage(error) {
  const response = error.response?.data;

  if (response?.errors) {
    return Object.values(response.errors).join(' ');
  }

  return (
    response?.message ||
    error.message ||
    'Unable to complete the operation.'
  );
}

function ManagePlayersPage() {
  const {
    players,
    teams,
    loading: playersLoading,
    error: playersError,
    refresh: refreshPlayers,
  } = usePlayers();

  const {
    tournaments,
    loading: tournamentsLoading,
    error: tournamentsError,
    refresh: refreshTournaments,
  } = useTournaments();

  const [search, setSearch] = useState('');
  const [tournamentId, setTournamentId] = useState('ALL');
  const [teamId, setTeamId] = useState('ALL');
  const [role, setRole] = useState('ALL');

  const [editor, setEditor] = useState(null);
  const [submitting, setSubmitting] = useState(false);

  const [actionError, setActionError] = useState('');
  const [successMessage, setSuccessMessage] = useState('');

  const loading =
    playersLoading || tournamentsLoading;

  const error =
    playersError || tournamentsError;

  const refresh = () => {
    refreshPlayers();
    refreshTournaments();
  };

  const availableTeams = teams.filter(
    (team) =>
      tournamentId === 'ALL' ||
      team.tournament?._id === tournamentId
  );

  const searchTerm = search.trim().toLowerCase();

  const filteredPlayers = players.filter((player) => {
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

    const matchesTournament =
      tournamentId === 'ALL' ||
      player.team?.tournament?._id === tournamentId;

    const matchesTeam =
      teamId === 'ALL' ||
      player.team?._id === teamId;

    const matchesRole =
      role === 'ALL' ||
      player.role === role;

    return (
      searchableText.includes(searchTerm) &&
      matchesTournament &&
      matchesTeam &&
      matchesRole
    );
  });

  const clearFeedback = () => {
    setActionError('');
    setSuccessMessage('');
  };

  const resetFilters = () => {
    setSearch('');
    setTournamentId('ALL');
    setTeamId('ALL');
    setRole('ALL');
  };

  const openCreateForm = () => {
    clearFeedback();

    const selectedTeam = teams.find(
      (team) => team._id === teamId
    );

    setEditor({
      player: null,

      initialTournamentId:
        selectedTeam?.tournament?._id ||
        (tournamentId === 'ALL' ? '' : tournamentId),

      initialTeamId:
        selectedTeam?._id || '',
    });
  };

  const openEditForm = (player) => {
    clearFeedback();

    setEditor({
      player,
    });
  };

  const closeForm = () => {
    setEditor(null);
    clearFeedback();
  };

  const handleSave = async (payload) => {
    if (submitting) return;

    clearFeedback();
    setSubmitting(true);

    try {
      const response = editor.player
        ? await updatePlayer(
            editor.player._id,
            payload
          )
        : await createPlayer(payload);

      setSuccessMessage(
        response.message ||
        'Player saved successfully.'
      );

      setEditor(null);
      resetFilters();

      refreshPlayers();
    } catch (error) {
      setActionError(getErrorMessage(error));
    } finally {
      setSubmitting(false);
    }
  };

  const handleDelete = async (player) => {
    if (submitting) return;

    const confirmed = window.confirm(
      `Delete "${player.name}"? ` +
      'This will remove the player from the visible directory.'
    );

    if (!confirmed) return;

    clearFeedback();
    setSubmitting(true);

    try {
      const response = await deletePlayer(player._id);

      setSuccessMessage(
        response.message ||
        'Player deleted successfully.'
      );

      refreshPlayers();
    } catch (error) {
      setActionError(getErrorMessage(error));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="management-page">
      <header className="management-heading">
        <h1>Manage Players</h1>

        <div className="management-heading-actions">
          <Button
            variant="secondary"
            onClick={refresh}
            disabled={
              loading || submitting || Boolean(editor)
            }
          >
            Refresh
          </Button>

          <Button
            onClick={openCreateForm}
            disabled={
              loading ||
              Boolean(error) ||
              submitting ||
              Boolean(editor) ||
              teams.length === 0 ||
              tournaments.length === 0
            }
          >
            <Plus size={18} aria-hidden="true" />
            Create Player
          </Button>
        </div>
      </header>

      {/* Feedback */}

      {successMessage && (
        <p className="management-success" role="status">
          {successMessage}
        </p>
      )}

      {actionError && !editor && (
        <p className="management-error" role="alert">
          {actionError}
        </p>
      )}

      {/* Prerequisite */}

      {!loading &&
        !error &&
        teams.length === 0 && (
          <Card className="management-form-card">
            <p className="management-muted">
              Register a team before adding players.
            </p>

            <div>
              <Link
                to="/admin/teams"
                className="btn btn--primary"
              >
                Manage Teams
              </Link>
            </div>
          </Card>
        )}

      {/* Player Form */}

      {editor && (
        <PlayerForm
          key={editor.player?._id || 'create'}
          player={editor.player}
          teams={teams}
          tournaments={tournaments}
          initialTournamentId={
            editor.initialTournamentId
          }
          initialTeamId={editor.initialTeamId}
          onSubmit={handleSave}
          onCancel={closeForm}
          submitting={submitting}
          serverError={actionError}
        />
      )}

      {/* Player List */}

      {loading ? (
        <Loader message="Fetching player records..." />
      ) : error ? (
        <ErrorState
          message={error}
          onRetry={refresh}
        />
      ) : (
        <>
          <div className="management-filters">
            <div className="management-search">
              <Search size={20} aria-hidden="true" />

              <input
                type="search"
                aria-label="Search players"
                placeholder="Search players or teams..."
                value={search}
                onChange={(event) =>
                  setSearch(event.target.value)
                }
              />
            </div>

            {/* Tournament Filter */}

            <select
              aria-label="Filter by tournament"
              value={tournamentId}
              onChange={(event) => {
                setTournamentId(event.target.value);
                setTeamId('ALL');
              }}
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

            {/* Team Filter */}

            <select
              aria-label="Filter by team"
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
                    ? ` — ${team.tournament.name}`
                    : ''}
                </option>
              ))}
            </select>

            {/* Role Filter */}

            <select
              aria-label="Filter by player role"
              value={role}
              onChange={(event) =>
                setRole(event.target.value)
              }
            >
              <option value="ALL">All Roles</option>

              {PLAYER_ROLES.map((role) => (
                <option key={role} value={role}>
                  {formatPlayerRole(role)}
                </option>
              ))}
            </select>

            <Button
              variant="secondary"
              onClick={resetFilters}
            >
              Reset Filters
            </Button>
          </div>

          <p className="management-muted" role="status">
            Showing {filteredPlayers.length} of{' '}
            {players.length} players
          </p>

          {filteredPlayers.length === 0 ? (
            <EmptyState
              title="No players found"
              message="Create a player or change the search filters."
            />
          ) : (
            <Card className="management-table-card">
              <div
                className="management-table-scroll"
                role="region"
                aria-label="Player management table"
                tabIndex={0}
              >
                <table
                  className="management-table"
                  aria-label="Players"
                >
                  <thead>
                    <tr>
                      <th scope="col">Player Name</th>
                      <th scope="col">Role</th>
                      <th scope="col">Team</th>
                      <th scope="col">Tournament</th>
                      <th scope="col">Actions</th>
                    </tr>
                  </thead>

                  <tbody>
                    {filteredPlayers.map((player) => (
                      <tr key={player._id}>
                        <th scope="row">
                          {player.name}
                        </th>

                        <td>
                          {formatPlayerRole(player.role)}
                        </td>

                        <td>
                          {player.team?._id ? (
                            <Link
                              className="management-resource-link"
                              to={`/teams/${player.team._id}`}
                            >
                              {player.team.name}
                            </Link>
                          ) : (
                            'Team unavailable'
                          )}
                        </td>

                        <td>
                          {player.team?.tournament?._id ? (
                            <Link
                              className="management-resource-link"
                              to={`/tournaments/${player.team.tournament._id}`}
                            >
                              {player.team.tournament.name}
                            </Link>
                          ) : (
                            'Tournament unavailable'
                          )}
                        </td>

                        <td>
                          <div className="management-row-actions">
                            <Link
                              to={`/players/${player._id}`}
                              className="btn btn--secondary"
                            >
                              View
                            </Link>

                            <Button
                              variant="secondary"
                              disabled={
                                submitting ||
                                Boolean(editor)
                              }
                              onClick={() =>
                                openEditForm(player)
                              }
                            >
                              Edit
                            </Button>

                            <Button
                              variant="danger"
                              disabled={
                                submitting ||
                                Boolean(editor)
                              }
                              onClick={() =>
                                handleDelete(player)
                              }
                            >
                              Delete
                            </Button>
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </Card>
          )}
        </>
      )}
    </div>
  );
}

export default ManagePlayersPage;