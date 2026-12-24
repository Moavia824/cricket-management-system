import { useState } from 'react';
import { Link } from 'react-router-dom';

import { Plus, Search } from 'lucide-react';

import useTeams from '../../hooks/useTeams';
import useTournaments from '../../hooks/useTournaments';

import {
  createTeam,
  updateTeam,
  deleteTeam,
} from '../../api/teamApi';

import TeamForm from '../../components/admin/TeamForm';

import Button from '../../components/common/Button';
import Card from '../../components/common/Card';
import Loader from '../../components/common/Loader';
import ErrorState from '../../components/common/ErrorState';
import EmptyState from '../../components/common/EmptyState';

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

function ManageTeamsPage() {
  const {
    teams,
    loading: teamsLoading,
    error: teamsError,
    refresh: refreshTeams,
  } = useTeams();

  const {
    tournaments,
    loading: tournamentsLoading,
    error: tournamentsError,
    refresh: refreshTournaments,
  } = useTournaments();

  const [search, setSearch] = useState('');
  const [tournamentId, setTournamentId] = useState('ALL');

  const [editor, setEditor] = useState(null);
  const [submitting, setSubmitting] = useState(false);

  const [actionError, setActionError] = useState('');
  const [successMessage, setSuccessMessage] = useState('');

  const loading = teamsLoading || tournamentsLoading;
  const error = teamsError || tournamentsError;

  const refresh = () => {
    refreshTeams();
    refreshTournaments();
  };

  const searchTerm = search.trim().toLowerCase();

  const filteredTeams = teams.filter((team) => {
    const searchableText = [
      team.name,
      team.shortName,
      team.tournament?.name,
    ]
      .filter(Boolean)
      .join(' ')
      .toLowerCase();

    const matchesTournament =
      tournamentId === 'ALL' ||
      team.tournament?._id === tournamentId;

    return (
      searchableText.includes(searchTerm) &&
      matchesTournament
    );
  });

  const clearFeedback = () => {
    setActionError('');
    setSuccessMessage('');
  };

  const openCreateForm = () => {
    clearFeedback();

    setEditor({
      team: null,
    });
  };

  const openEditForm = (team) => {
    clearFeedback();

    setEditor({
      team,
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
      const response = editor.team
        ? await updateTeam(editor.team._id, payload)
        : await createTeam(payload);

      setSuccessMessage(
        response.message ||
        'Team saved successfully.'
      );

      setEditor(null);
      setSearch('');
      setTournamentId('ALL');

      refreshTeams();
    } catch (error) {
      setActionError(getErrorMessage(error));
    } finally {
      setSubmitting(false);
    }
  };

  const handleDelete = async (team) => {
    if (submitting) return;

    const confirmed = window.confirm(
      `Delete "${team.name}"? ` +
      'This will remove it from the visible team list.'
    );

    if (!confirmed) return;

    clearFeedback();
    setSubmitting(true);

    try {
      const response = await deleteTeam(team._id);

      setSuccessMessage(
        response.message ||
        'Team deleted successfully.'
      );

      refreshTeams();
    } catch (error) {
      setActionError(getErrorMessage(error));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="management-page">
      <header className="management-heading">
        <h1>Manage Teams</h1>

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
              tournaments.length === 0
            }
          >
            <Plus size={18} aria-hidden="true" />
            Create Team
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

      {/* Missing tournament prerequisite */}

      {!loading &&
        !error &&
        tournaments.length === 0 && (
          <Card className="management-form-card">
            <p className="management-muted">
              Create a tournament before registering teams.
            </p>

            <div>
              <Link
                to="/admin/tournaments"
                className="btn btn--primary"
              >
                Manage Tournaments
              </Link>
            </div>
          </Card>
        )}

      {/* Create / Edit Form */}

      {editor && (
        <TeamForm
          key={editor.team?._id || 'create'}
          team={editor.team}
          tournaments={tournaments}
          initialTournamentId={
            tournamentId === 'ALL'
              ? ''
              : tournamentId
          }
          onSubmit={handleSave}
          onCancel={closeForm}
          submitting={submitting}
          serverError={actionError}
        />
      )}

      {/* Team List */}

      {loading ? (
        <Loader message="Fetching teams and tournaments..." />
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
                aria-label="Search teams"
                placeholder="Search teams..."
                value={search}
                onChange={(event) =>
                  setSearch(event.target.value)
                }
              />
            </div>

            <select
              aria-label="Filter teams by tournament"
              value={tournamentId}
              onChange={(event) =>
                setTournamentId(event.target.value)
              }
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

          <p className="management-muted" role="status">
            Showing {filteredTeams.length} of{' '}
            {teams.length} teams
          </p>

          {filteredTeams.length === 0 ? (
            <EmptyState
              title="No teams found"
              message="Create a team or change the search filters."
            />
          ) : (
            <Card className="management-table-card">
              <div
                className="management-table-scroll"
                role="region"
                aria-label="Team management table"
                tabIndex={0}
              >
                <table
                  className="management-table"
                  aria-label="Teams"
                >
                  <thead>
                    <tr>
                      <th scope="col">Team Name</th>
                      <th scope="col">Short Name</th>
                      <th scope="col">Tournament</th>
                      <th scope="col">Actions</th>
                    </tr>
                  </thead>

                  <tbody>
                    {filteredTeams.map((team) => (
                      <tr key={team._id}>
                        <th scope="row">
                          <div className="management-team-identity">
                            <span className="management-team-avatar">
                              {team.shortName}
                            </span>

                            <span>{team.name}</span>
                          </div>
                        </th>

                        <td>{team.shortName}</td>

                        <td>
                          {team.tournament?._id ? (
                            <Link
                              className="management-resource-link"
                              to={`/tournaments/${team.tournament._id}`}
                            >
                              {team.tournament.name}
                            </Link>
                          ) : (
                            'Tournament unavailable'
                          )}
                        </td>

                        <td>
                          <div className="management-row-actions">
                            <Link
                              to={`/teams/${team._id}`}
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
                                openEditForm(team)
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
                                handleDelete(team)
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

export default ManageTeamsPage;