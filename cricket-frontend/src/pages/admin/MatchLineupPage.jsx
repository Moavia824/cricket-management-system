import { useState } from 'react';
import { Link, useParams } from 'react-router-dom';

import { ArrowLeft } from 'lucide-react';

import useMatchLineup from '../../hooks/useMatchLineup';

import {
  setPlayingXI,
} from '../../api/matchApi';

import LineupSelector from
  '../../components/admin/LineupSelector';

import Button from '../../components/common/Button';
import Card from '../../components/common/Card';
import Loader from '../../components/common/Loader';
import ErrorState from '../../components/common/ErrorState';
import StatusBadge from '../../components/common/StatusBadge';

import {
  formatMatchDate,
} from '../../utils/cricketFormatters';

import '../../styles/adminManagement.css';
import './MatchLineupPage.css';

function LineupEditor({
  data,
  onSaved,
  onRefresh,
}) {
  const {
    match,
    teamAPlayers,
    teamBPlayers,
  } = data;

  const savedTeamA = match.teamAPlayers || [];
  const savedTeamB = match.teamBPlayers || [];

  const hasSavedLineup =
    savedTeamA.length > 0 ||
    savedTeamB.length > 0;

  const allowedStatus =
    ['SCHEDULED', 'LIVE'].includes(match.status);

  const readOnly =
    hasSavedLineup || !allowedStatus;

  const [selectedA, setSelectedA] =
    useState(savedTeamA);

  const [selectedB, setSelectedB] =
    useState(savedTeamB);

  const [submitting, setSubmitting] =
    useState(false);

  const [actionError, setActionError] =
    useState('');

  const togglePlayer = (setter, playerId) => {
    if (readOnly || submitting) return;

    setActionError('');

    setter((previous) => {
      if (previous.includes(playerId)) {
        return previous.filter(
          (id) => id !== playerId
        );
      }

      if (previous.length >= 11) {
        return previous;
      }

      return [...previous, playerId];
    });
  };

  const totalSelected =
    selectedA.length + selectedB.length;

  const uniquePlayers = new Set([
    ...selectedA,
    ...selectedB,
  ]);

  const canSubmit =
    !readOnly &&
    !submitting &&
    selectedA.length === 11 &&
    selectedB.length === 11 &&
    uniquePlayers.size === 22;

  const handleSave = async () => {
    if (!canSubmit) return;

    const confirmed = window.confirm(
      'Confirm both Playing XI lineups? ' +
      'The saved selections cannot be changed.'
    );

    if (!confirmed) return;

    setActionError('');
    setSubmitting(true);

    try {
      const response = await setPlayingXI(
        match._id,
        {
          teamAPlayers: selectedA,
          teamBPlayers: selectedB,
        }
      );

      onSaved(
        response.message ||
        'Playing XI configured successfully.'
      );
    } catch (error) {
      setActionError(
        error.response?.data?.message ||
        'Unable to save the lineup. Refresh to check ' +
        'whether the operation succeeded before retrying.'
      );
    } finally {
      setSubmitting(false);
    }
  };

  const handleRefresh = () => {
    if (submitting) return;

    if (
      !readOnly &&
      totalSelected > 0 &&
      !window.confirm(
        'Refresh match data? Unsaved selections will be discarded.'
      )
    ) {
      return;
    }

    onRefresh();
  };

  return (
    <>
      {/* Match Summary */}

      <Card className="lineup-match-summary">
        <div className="lineup-match-heading">
          <div>
            <p className="management-muted">
              {match.tournament?.name || 'Tournament'}
            </p>

            <h2>
              {match.teamA?.name || 'Team A'}
              {' vs '}
              {match.teamB?.name || 'Team B'}
            </h2>

            <p className="management-muted">
              {formatMatchDate(match.matchDate)}
            </p>
          </div>

          <StatusBadge status={match.status} />
        </div>

        <div>
          <Button
            variant="secondary"
            onClick={handleRefresh}
            disabled={submitting}
          >
            Refresh
          </Button>
        </div>
      </Card>

      {/* Configuration State */}

      {hasSavedLineup ? (
        <p className="management-success" role="status">
          {savedTeamA.length === 11 &&
          savedTeamB.length === 11
            ? 'Playing XI has already been configured.'
            : 'Existing lineup data is locked. Review the saved players.'}
          {' '}Saved lineups cannot be modified.
        </p>
      ) : !allowedStatus ? (
        <p className="management-muted">
          Lineups cannot be configured for a match
          with this status.
        </p>
      ) : (
        <div className="lineup-warning">
          Select exactly 11 players from each team.
          Playing XI cannot be changed after confirmation.
        </div>
      )}

      {/* Team Lineups */}

      <div className="lineup-grid">
        <LineupSelector
          team={match.teamA}
          players={teamAPlayers}
          selectedPlayers={selectedA}
          onToggle={(playerId) =>
            togglePlayer(setSelectedA, playerId)
          }
          readOnly={readOnly}
          disabled={submitting}
        />

        <LineupSelector
          team={match.teamB}
          players={teamBPlayers}
          selectedPlayers={selectedB}
          onToggle={(playerId) =>
            togglePlayer(setSelectedB, playerId)
          }
          readOnly={readOnly}
          disabled={submitting}
        />
      </div>

      {actionError && (
        <p className="management-error" role="alert">
          {actionError}
        </p>
      )}

      {/* Save Controls */}

      {!readOnly && (
        <Card className="lineup-save-bar">
          <div>
            <strong>
              {totalSelected}/22 players selected
            </strong>

            <p className="management-muted">
              {canSubmit
                ? 'Both lineups are ready.'
                : 'Select exactly 11 players from each team.'}
            </p>
          </div>

          <div className="management-heading-actions">
            <Button
              variant="secondary"
              disabled={submitting}
              onClick={() => {
                setSelectedA([]);
                setSelectedB([]);
                setActionError('');
              }}
            >
              Clear Selection
            </Button>

            <Button
              disabled={!canSubmit}
              onClick={handleSave}
            >
              {submitting
                ? 'Saving...'
                : 'Confirm Playing XI'}
            </Button>
          </div>
        </Card>
      )}
    </>
  );
}

function MatchLineupContent({ matchId }) {
  const {
    data,
    loading,
    error,
    refresh,
  } = useMatchLineup(matchId);

  const [successMessage, setSuccessMessage] =
    useState('');

  const handleSaved = (message) => {
    setSuccessMessage(message);
    refresh();
  };

  return (
    <div className="management-page">
      <Link
        to="/admin/matches"
        className="lineup-back-link"
      >
        <ArrowLeft size={18} aria-hidden="true" />
        All Matches
      </Link>

      <header className="management-heading">
        <h1>Playing XI</h1>
      </header>

      {successMessage && (
        <p className="management-success" role="status">
          {successMessage}
        </p>
      )}

      {loading ? (
        <Loader message="Fetching team lineups..." />
      ) : error ? (
        <ErrorState
          message={error}
          onRetry={refresh}
        />
      ) : data ? (
        <LineupEditor
          data={data}
          onSaved={handleSaved}
          onRefresh={refresh}
        />
      ) : null}
    </div>
  );
}

function MatchLineupPage() {
  const { matchId } = useParams();

  return (
    <MatchLineupContent
      key={matchId}
      matchId={matchId}
    />
  );
}

export default MatchLineupPage;