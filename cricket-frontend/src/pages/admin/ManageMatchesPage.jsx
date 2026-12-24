import { useState } from "react";
import { Link } from "react-router-dom";

import { Plus, Search } from "lucide-react";

import useMatches from "../../hooks/useMatches";
import useTeams from "../../hooks/useTeams";
import useTournaments from "../../hooks/useTournaments";

import {
  createMatch,
  updateMatch,
  deleteMatch,
  abandonMatch,
} from "../../api/matchApi";

import MatchForm from "../../components/admin/MatchForm";
import AbandonMatchForm from "../../components/admin/AbandonMatchForm";

import Button from "../../components/common/Button";
import Card from "../../components/common/Card";
import Loader from "../../components/common/Loader";
import ErrorState from "../../components/common/ErrorState";
import EmptyState from "../../components/common/EmptyState";
import StatusBadge from "../../components/common/StatusBadge";

import { formatMatchDate } from "../../utils/cricketFormatters";

import "../../styles/adminManagement.css";

function getErrorMessage(error) {
  const response = error.response?.data;

  if (response?.errors) {
    return Object.values(response.errors).join(" ");
  }

  return (
    response?.message ||
    error.message ||
    "Unable to complete the operation."
  );
}

function ManageMatchesPage() {
  // Data fetching

  const {
    matches,
    loading: matchesLoading,
    error: matchesError,
    refresh: refreshMatches,
  } = useMatches();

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

  // Filter states

  const [search, setSearch] = useState("");
  const [tournamentId, setTournamentId] = useState("ALL");
  const [status, setStatus] = useState("ALL");

  // Form states

  const [editor, setEditor] = useState(null);
  const [abandoningMatch, setAbandoningMatch] = useState(null);

  const [submitting, setSubmitting] = useState(false);

  // Feedback states

  const [actionError, setActionError] = useState("");
  const [successMessage, setSuccessMessage] = useState("");

  // Derived values

  const hasOpenForm = Boolean(editor || abandoningMatch);

  const loading =
    matchesLoading ||
    teamsLoading ||
    tournamentsLoading;

  const error =
    matchesError ||
    teamsError ||
    tournamentsError;

  const eligibleTournaments = tournaments.filter(
    (tournament) =>
      ["UPCOMING", "LIVE"].includes(tournament.status)
  );

  const hasSchedulableTournament =
    eligibleTournaments.some(
      (tournament) =>
        teams.filter(
          (team) =>
            team.tournament?._id === tournament._id
        ).length >= 2
    );

  const searchTerm = search.trim().toLowerCase();

  const filteredMatches = matches.filter((match) => {
    const searchableText = [
      match.teamA?.name,
      match.teamA?.shortName,
      match.teamB?.name,
      match.teamB?.shortName,
      match.tournament?.name,
    ]
      .filter(Boolean)
      .join(" ")
      .toLowerCase();

    const matchesTournament =
      tournamentId === "ALL" ||
      match.tournament?._id === tournamentId;

    const matchesStatus =
      status === "ALL" ||
      match.status === status;

    return (
      searchableText.includes(searchTerm) &&
      matchesTournament &&
      matchesStatus
    );
  });

  // Utility functions

  const refresh = () => {
    refreshMatches();
    refreshTeams();
    refreshTournaments();
  };

  const clearFeedback = () => {
    setActionError("");
    setSuccessMessage("");
  };

  const resetFilters = () => {
    setSearch("");
    setTournamentId("ALL");
    setStatus("ALL");
  };

  // Create and edit form handlers

  const openCreateForm = () => {
    clearFeedback();

    const validSelection =
      eligibleTournaments.some(
        (tournament) =>
          tournament._id === tournamentId
      );

    setEditor({
      match: null,
      initialTournamentId:
        validSelection ? tournamentId : "",
    });
  };

  const openEditForm = (match) => {
    clearFeedback();

    setEditor({
      match,
    });
  };

  const closeForm = () => {
    setEditor(null);
    clearFeedback();
  };

  // Save match

  const handleSave = async (payload) => {
    if (submitting) return;

    clearFeedback();
    setSubmitting(true);

    try {
      const response = editor.match
        ? await updateMatch(
            editor.match._id,
            payload
          )
        : await createMatch(payload);

      setSuccessMessage(
        response.message ||
          "Match saved successfully."
      );

      setEditor(null);
      resetFilters();

      refreshMatches();
    } catch (error) {
      setActionError(getErrorMessage(error));
    } finally {
      setSubmitting(false);
    }
  };

  // Delete match

  const handleDelete = async (match) => {
    if (submitting) return;

    const matchName =
      `${match.teamA?.name || "Team A"} vs ` +
      `${match.teamB?.name || "Team B"}`;

    const warning =
      match.status === "ABANDONED"
        ? " Deleting an abandoned match may change tournament standings."
        : "";

    const confirmed = window.confirm(
      `Delete "${matchName}"?${warning}`
    );

    if (!confirmed) return;

    clearFeedback();
    setSubmitting(true);

    try {
      const response = await deleteMatch(match._id);

      setSuccessMessage(
        response.message ||
          "Match deleted successfully."
      );

      refreshMatches();
    } catch (error) {
      setActionError(getErrorMessage(error));
    } finally {
      setSubmitting(false);
    }
  };

  // Abandonment form handlers

  const openAbandonForm = (match) => {
    clearFeedback();

    setAbandoningMatch(match);
  };

  const closeAbandonForm = () => {
    setAbandoningMatch(null);

    clearFeedback();
  };

  // Abandon match

  const handleAbandon = async (payload) => {
    if (submitting || !abandoningMatch) return;

    clearFeedback();
    setSubmitting(true);

    try {
      const response = await abandonMatch(
        abandoningMatch._id,
        payload
      );

      setSuccessMessage(
        response.message ||
          "Match abandoned successfully."
      );

      setAbandoningMatch(null);

      resetFilters();
      refreshMatches();
    } catch (error) {
      setActionError(getErrorMessage(error));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="management-page">
      {/* Page Heading */}

      <header className="management-heading">
        <h1>Manage Matches</h1>

        <div className="management-heading-actions">
          <Button
            variant="secondary"
            onClick={refresh}
            disabled={
              loading ||
              submitting ||
              hasOpenForm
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
              hasOpenForm ||
              !hasSchedulableTournament
            }
          >
            <Plus size={18} aria-hidden="true" />
            Schedule Match
          </Button>
        </div>
      </header>

      {/* Feedback */}

      {successMessage && (
        <p
          className="management-success"
          role="status"
        >
          {successMessage}
        </p>
      )}

      {actionError && !hasOpenForm && (
        <p
          className="management-error"
          role="alert"
        >
          {actionError}
        </p>
      )}

      {/* Match Scheduling Prerequisites */}

      {!loading &&
        !error &&
        !hasSchedulableTournament && (
          <Card className="management-form-card">
            <p className="management-muted">
              An upcoming or live tournament with at
              least two registered teams is required
              to schedule a match.
            </p>

            <div className="management-heading-actions">
              <Link
                to="/admin/tournaments"
                className="btn btn--secondary"
              >
                Manage Tournaments
              </Link>

              <Link
                to="/admin/teams"
                className="btn btn--secondary"
              >
                Manage Teams
              </Link>
            </div>
          </Card>
        )}

      {/* Create / Edit Match Form */}

      {editor && (
        <MatchForm
          key={editor.match?._id || "create"}
          match={editor.match}
          teams={teams}
          tournaments={tournaments}
          initialTournamentId={
            editor.initialTournamentId
          }
          onSubmit={handleSave}
          onCancel={closeForm}
          submitting={submitting}
          serverError={actionError}
        />
      )}

      {/* Abandon Match Form */}

      {abandoningMatch && (
        <AbandonMatchForm
          key={abandoningMatch._id}
          match={abandoningMatch}
          onSubmit={handleAbandon}
          onCancel={closeAbandonForm}
          submitting={submitting}
          serverError={actionError}
        />
      )}

      {/* Match List */}

      {loading ? (
        <Loader message="Fetching match records..." />
      ) : error ? (
        <ErrorState
          message={error}
          onRetry={refresh}
        />
      ) : (
        <>
          {/* Search and Filters */}

          <div className="management-filters">
            <div className="management-search">
              <Search
                size={20}
                aria-hidden="true"
              />

              <input
                type="search"
                aria-label="Search matches"
                placeholder="Search teams or tournaments..."
                value={search}
                onChange={(event) =>
                  setSearch(event.target.value)
                }
              />
            </div>

            {/* Tournament Filter */}

            <select
              aria-label="Filter matches by tournament"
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

            {/* Status Filter */}

            <select
              aria-label="Filter matches by status"
              value={status}
              onChange={(event) =>
                setStatus(event.target.value)
              }
            >
              <option value="ALL">
                All Statuses
              </option>

              <option value="SCHEDULED">
                Scheduled
              </option>

              <option value="LIVE">
                Live
              </option>

              <option value="COMPLETED">
                Completed
              </option>

              <option value="ABANDONED">
                Abandoned
              </option>
            </select>

            <Button
              variant="secondary"
              onClick={resetFilters}
            >
              Reset Filters
            </Button>
          </div>

          {/* Match Count */}

          <p
            className="management-muted"
            role="status"
          >
            Showing {filteredMatches.length} of{" "}
            {matches.length} matches
          </p>

          {/* Match Table */}

          {filteredMatches.length === 0 ? (
            <EmptyState
              title="No matches found"
              message="Schedule a match or change the search filters."
            />
          ) : (
            <Card className="management-table-card">
              <div
                className="management-table-scroll"
                role="region"
                aria-label="Match management table"
                tabIndex={0}
              >
                <table
                  className="management-table"
                  aria-label="Matches"
                >
                  <thead>
                    <tr>
                      <th scope="col">
                        Match
                      </th>

                      <th scope="col">
                        Tournament
                      </th>

                      <th scope="col">
                        Match Date
                      </th>

                      <th scope="col">
                        Status
                      </th>

                      <th scope="col">
                        Actions
                      </th>
                    </tr>
                  </thead>

                  <tbody>
                    {filteredMatches.map((match) => {
                      const canEdit =
                        match.status === "SCHEDULED" &&
                        eligibleTournaments.some(
                          (tournament) =>
                            tournament._id ===
                            match.tournament?._id
                        );

                      const canDelete = [
                        "SCHEDULED",
                        "ABANDONED",
                      ].includes(match.status);

                      const canAbandon = [
                        "SCHEDULED",
                        "LIVE",
                      ].includes(match.status);

                      const hasLineup =
                        (match.teamAPlayers?.length || 0) > 0 ||
                        (match.teamBPlayers?.length || 0) > 0;

                      const canConfigureLineup =
                        ["SCHEDULED", "LIVE"].includes(
                          match.status
                        ) && !hasLineup;

                      return (
                        <tr key={match._id}>
                          {/* Match Teams */}

                          <th scope="row">
                            <div className="management-match-identity">
                              <span>
                                {match.teamA?.name ||
                                  "Unknown team"}
                              </span>

                              <span className="management-match-versus">
                                vs
                              </span>

                              <span>
                                {match.teamB?.name ||
                                  "Unknown team"}
                              </span>
                            </div>
                          </th>

                          {/* Tournament */}

                          <td>
                            {match.tournament?._id ? (
                              <Link
                                className="management-resource-link"
                                to={`/tournaments/${match.tournament._id}`}
                              >
                                {match.tournament.name}
                              </Link>
                            ) : (
                              "Tournament unavailable"
                            )}
                          </td>

                          {/* Match Date */}

                          <td>
                            {formatMatchDate(
                              match.matchDate
                            )}
                          </td>

                          {/* Match Status */}

                          <td>
                            <div className="management-match-identity">
                              <div>
                                <StatusBadge
                                  status={match.status}
                                />
                              </div>

                              {match.status === "ABANDONED" &&
                                match.abandonReason && (
                                  <span className="management-abandon-reason">
                                    {match.abandonReason}
                                  </span>
                                )}
                            </div>
                          </td>

                          {/* Match Actions */}

                          <td>
                            <div className="management-row-actions">
                              <Link
                                to={`/matches/${match._id}`}
                                className="btn btn--secondary"
                              >
                                View
                              </Link>

                              <Link
                                to={`/admin/matches/${match._id}/lineup`}
                                className="btn btn--secondary"
                              >
                                {canConfigureLineup
                                  ? "Set XI"
                                  : "View XI"}
                              </Link>

                              <Button
                                variant="secondary"
                                disabled={
                                  submitting ||
                                  hasOpenForm ||
                                  !canEdit
                                }
                                onClick={() =>
                                  openEditForm(match)
                                }
                              >
                                Edit
                              </Button>

                              {canAbandon && (
                                <Button
                                  variant="danger"
                                  disabled={
                                    submitting ||
                                    hasOpenForm
                                  }
                                  onClick={() =>
                                    openAbandonForm(match)
                                  }
                                >
                                  Abandon
                                </Button>
                              )}

                              <Button
                                variant="danger"
                                disabled={
                                  submitting ||
                                  hasOpenForm ||
                                  !canDelete
                                }
                                onClick={() =>
                                  handleDelete(match)
                                }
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

export default ManageMatchesPage;