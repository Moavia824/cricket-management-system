import { useState } from "react";
import { Link } from "react-router-dom";

import { Plus, Search } from "lucide-react";

import useTournaments from "../../hooks/useTournaments";

import {
  createTournament,
  updateTournament,
  deleteTournament,
  completeTournament,
} from "../../api/tournamentApi";

import TournamentForm from "../../components/admin/TournamentForm";

import Button from "../../components/common/Button";
import Card from "../../components/common/Card";
import Loader from "../../components/common/Loader";
import ErrorState from "../../components/common/ErrorState";
import EmptyState from "../../components/common/EmptyState";
import StatusBadge from "../../components/common/StatusBadge";

import { formatTournamentDate } from "../../utils/cricketFormatters";

import "../../styles/adminManagement.css";

function getErrorMessage(error) {
  const response = error.response?.data;

  if (response?.errors) {
    return Object.values(response.errors).join(" ");
  }

  return (
    response?.message || error.message || "Unable to complete the operation."
  );
}

function ManageTournamentsPage() {
  const { tournaments, loading, error, refresh } = useTournaments();

  const [search, setSearch] = useState("");
  const [status, setStatus] = useState("ALL");

  const [editor, setEditor] = useState(null);

  const [submitting, setSubmitting] = useState(false);
  const [actionError, setActionError] = useState("");
  const [successMessage, setSuccessMessage] = useState("");

  const searchTerm = search.trim().toLowerCase();

  const filteredTournaments = tournaments.filter((tournament) => {
    const matchesSearch = tournament.name.toLowerCase().includes(searchTerm);

    const matchesStatus = status === "ALL" || tournament.status === status;

    return matchesSearch && matchesStatus;
  });

  const clearFeedback = () => {
    setActionError("");
    setSuccessMessage("");
  };

  const openCreateForm = () => {
    clearFeedback();

    setEditor({
      tournament: null,
    });
  };

  const openEditForm = (tournament) => {
    clearFeedback();

    setEditor({
      tournament,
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
      const response = editor.tournament
        ? await updateTournament(editor.tournament._id, payload)
        : await createTournament(payload);

      setSuccessMessage(response.message || "Tournament saved successfully.");

      setEditor(null);
      setSearch("");
      setStatus("ALL");
      refresh();
    } catch (error) {
      setActionError(getErrorMessage(error));
    } finally {
      setSubmitting(false);
    }
  };

  const handleDelete = async (tournament) => {
    if (submitting) return;

    const confirmed = window.confirm(
      `Delete "${tournament.name}"? ` +
        "This will remove it from the visible tournament list.",
    );

    if (!confirmed) return;

    clearFeedback();
    setSubmitting(true);

    try {
      const response = await deleteTournament(tournament._id);

      setSuccessMessage(response.message || "Tournament deleted successfully.");

      refresh();
    } catch (error) {
      setActionError(getErrorMessage(error));
    } finally {
      setSubmitting(false);
    }
  };

  const handleComplete = async (tournament) => {
    if (submitting) return;

    const confirmed = window.confirm(
      `Complete "${tournament.name}"? ` +
        "All matches must be completed or abandoned. " +
        "This action cannot be reversed.",
    );

    if (!confirmed) return;

    clearFeedback();
    setSubmitting(true);

    try {
      const response = await completeTournament(tournament._id);

      setSuccessMessage(
        response.message || "Tournament completed successfully.",
      );

      setStatus("ALL");

      refresh();
    } catch (error) {
      const unfinishedMatches = error.response?.data?.unfinishedMatches;

      const message = getErrorMessage(error);

      setActionError(
        Number.isInteger(unfinishedMatches)
          ? `${message}. Unfinished matches: ${unfinishedMatches}.`
          : message,
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="management-page">
      <header className="management-heading">
        <h1>Manage Tournaments</h1>

        <div className="management-heading-actions">
          <Button
            variant="secondary"
            onClick={refresh}
            disabled={loading || submitting || Boolean(editor)}
          >
            Refresh
          </Button>

          <Button
            onClick={openCreateForm}
            disabled={submitting || Boolean(editor)}
          >
            <Plus size={18} aria-hidden="true" />
            Create Tournament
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

      {/* Create / Edit Form */}

      {editor && (
        <TournamentForm
          key={editor.tournament?._id || "create"}
          tournament={editor.tournament}
          onSubmit={handleSave}
          onCancel={closeForm}
          submitting={submitting}
          serverError={actionError}
        />
      )}

      {/* Tournament List */}

      {loading ? (
        <Loader message="Fetching tournaments..." />
      ) : error ? (
        <ErrorState message={error} onRetry={refresh} />
      ) : (
        <>
          <div className="management-filters">
            <div className="management-search">
              <Search size={20} aria-hidden="true" />

              <input
                type="search"
                aria-label="Search tournaments"
                placeholder="Search tournaments..."
                value={search}
                onChange={(event) => setSearch(event.target.value)}
              />
            </div>

            <select
              aria-label="Filter by tournament status"
              value={status}
              onChange={(event) => setStatus(event.target.value)}
            >
              <option value="ALL">All Statuses</option>
              <option value="UPCOMING">Upcoming</option>
              <option value="LIVE">Live</option>
              <option value="COMPLETED">Completed</option>
              <option value="CANCELLED">Cancelled</option>
            </select>
          </div>

          <p className="management-muted" role="status">
            Showing {filteredTournaments.length} of {tournaments.length}{" "}
            tournaments
          </p>

          {filteredTournaments.length === 0 ? (
            <EmptyState
              title="No tournaments found"
              message="Create a tournament or change the search filters."
            />
          ) : (
            <Card className="management-table-card">
              <div
                className="management-table-scroll"
                role="region"
                aria-label="Tournament management table"
                tabIndex={0}
              >
                <table className="management-table" aria-label="Tournaments">
                  <thead>
                    <tr>
                      <th scope="col">Name</th>
                      <th scope="col">Format</th>
                      <th scope="col">Overs</th>
                      <th scope="col">Start Date</th>
                      <th scope="col">End Date</th>
                      <th scope="col">Status</th>
                      <th scope="col">Actions</th>
                    </tr>
                  </thead>

                  <tbody>
                    {filteredTournaments.map((tournament) => {
                      const canEdit =
                        tournament.status !== "LIVE" &&
                        tournament.status !== "COMPLETED";

                      const canDelete = tournament.status !== "LIVE";

                      const canComplete = tournament.status === "LIVE";

                      return (
                        <tr key={tournament._id}>
                          <th scope="row">{tournament.name}</th>

                          <td>{tournament.format}</td>
                          <td>{tournament.overs}</td>

                          <td>{formatTournamentDate(tournament.startDate)}</td>

                          <td>{formatTournamentDate(tournament.endDate)}</td>

                          <td>
                            <StatusBadge status={tournament.status} />
                          </td>

                          <td>
                            <div className="management-row-actions">
                              <Link
                                to={`/tournaments/${tournament._id}`}
                                className="btn btn--secondary"
                              >
                                View
                              </Link>

                              <Button
                                variant="secondary"
                                disabled={
                                  submitting || Boolean(editor) || !canEdit
                                }
                                onClick={() => openEditForm(tournament)}
                              >
                                Edit
                              </Button>

                              {canComplete && (
                                <Button
                                  variant="primary"
                                  disabled={submitting || Boolean(editor)}
                                  onClick={() => handleComplete(tournament)}
                                >
                                  Complete
                                </Button>
                              )}

                              <Button
                                variant="danger"
                                disabled={
                                  submitting || Boolean(editor) || !canDelete
                                }
                                onClick={() => handleDelete(tournament)}
                              >
                                Delete
                              </Button>
                            </div>
                          </td>
                        </tr>
                      );
                    })}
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

export default ManageTournamentsPage;
