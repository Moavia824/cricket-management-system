import { Link } from 'react-router-dom';

import useScorerInnings from '../../hooks/useScorerInnings';

import Card from '../common/Card';
import Loader from '../common/Loader';
import ErrorState from '../common/ErrorState';
import StatusBadge from '../common/StatusBadge';

import DeliveryControls from './DeliveryControls';
import OpeningPlayersForm from './OpeningPlayersForm';

import { formatScore } from '../../utils/cricketFormatters';

import './LiveScoringConsole.css';

function CurrentPlayer({ label, name }) {
  return (
    <Card className="scorer-current-player">
      <span>{label}</span>
      <strong>{name}</strong>
    </Card>
  );
}

function LiveScoringConsole({
  matchId,
  inningsId,
  onSetup,
  onDelivery,
  onRefresh,
  submitting,
  needsRefresh,
}) {
  const {
    data,
    loading,
    error,
  } = useScorerInnings(matchId, inningsId);

  if (loading) {
    return (
      <Loader message="Fetching innings details..." />
    );
  }

  if (error) {
    return (
      <ErrorState
        message={error}
        onRetry={onRefresh}
      />
    );
  }

  if (!data) return null;

  const {
    match,
    innings,
    players,
  } = data;

  if (
    match.status !== 'LIVE' ||
    innings.status !== 'IN_PROGRESS'
  ) {
    return (
      <ErrorState
        title="Match state changed"
        message="This innings is no longer available for scoring. Refresh to continue."
        onRetry={onRefresh}
      />
    );
  }

  const teamAId = match.teamA?._id;
  const teamBId = match.teamB?._id;

  const battingTeamId =
    innings.battingTeam?._id;

  const bowlingTeamId =
    innings.bowlingTeam?._id;

  const validTeams =
    Boolean(teamAId && teamBId) &&
    teamAId !== teamBId &&
    [teamAId, teamBId].includes(battingTeamId) &&
    [teamAId, teamBId].includes(bowlingTeamId) &&
    battingTeamId !== bowlingTeamId;

  if (!validTeams) {
    return (
      <ErrorState
        message="Unable to identify the innings teams."
        onRetry={onRefresh}
      />
    );
  }

  const isTeamABatting =
    battingTeamId === teamAId;

  const battingLineup = isTeamABatting
    ? match.teamAPlayers || []
    : match.teamBPlayers || [];

  const bowlingLineup = isTeamABatting
    ? match.teamBPlayers || []
    : match.teamAPlayers || [];

  const hasPlayingXI =
    battingLineup.length === 11 &&
    bowlingLineup.length === 11;

  const battingPlayers = players.filter(
    (player) =>
      battingLineup.includes(player._id) &&
      player.team?._id === battingTeamId
  );

  const bowlingPlayers = players.filter(
    (player) =>
      bowlingLineup.includes(player._id) &&
      player.team?._id === bowlingTeamId
  );

  const getPlayerName = (playerId) => {
    if (!playerId) return 'Not selected';

    return (
      players.find(
        (player) => player._id === playerId
      )?.name || 'Player unavailable'
    );
  };

  const setupRequired =
    !innings.currentStriker &&
    !innings.currentNonStriker &&
    !innings.currentBowler &&
    innings.legalBalls === 0 &&
    innings.totalRuns === 0 &&
    innings.wickets === 0;

  const scoringFinished =
    innings.remainingBalls === 0 ||
    innings.wickets >= 10 ||
    innings.legalBalls >= innings.oversLimit * 6 ||
    (
      innings.target != null &&
      innings.totalRuns >= innings.target
    );

  const requiresBatsman =
    !innings.currentStriker ||
    !innings.currentNonStriker;

  const requiresBowler =
    !innings.currentBowler;

  const hasEligibleCurrentPlayers =
    battingPlayers.some(
      (player) => player._id === innings.currentStriker
    ) &&
    battingPlayers.some(
      (player) => player._id === innings.currentNonStriker
    ) &&
    bowlingPlayers.some(
      (player) => player._id === innings.currentBowler
    ) &&
    new Set([
      innings.currentStriker,
      innings.currentNonStriker,
      innings.currentBowler,
    ]).size === 3;

  const canRecordDelivery =
    match.status === 'LIVE' &&
    innings.status === 'IN_PROGRESS' &&
    hasPlayingXI &&
    hasEligibleCurrentPlayers &&
    !scoringFinished &&
    !setupRequired &&
    !requiresBatsman &&
    !requiresBowler &&
    !needsRefresh &&
    !submitting;

  const hasOpeningCandidates =
    battingPlayers.length >= 2 &&
    bowlingPlayers.length >= 1;

  const runRate =
    innings.legalBalls > 0
      ? (
          (innings.totalRuns * 6) /
          innings.legalBalls
        ).toFixed(2)
      : '—';

  return (
    <section className="live-scoring-console">
      <Card className="scorer-scoreboard">
        <div className="scorer-scoreboard-heading">
          <h2>
            Innings {innings.inningsNumber}
          </h2>

          <StatusBadge status={innings.status} />
        </div>

        <h3>{innings.battingTeam?.name}</h3>

        <strong className="scorer-scoreboard-score">
          {formatScore(innings)}
        </strong>

        <p>
          {innings.overs} /{' '}
          {innings.oversLimit} overs
        </p>

        <div className="scorer-scoreboard-stats">
          <div>
            <span>Run Rate</span>
            <strong>{runRate}</strong>
          </div>

          <div>
            <span>Extras</span>
            <strong>{innings.extras}</strong>
          </div>

          <div>
            <span>Remaining Balls</span>
            <strong>{innings.remainingBalls}</strong>
          </div>

          {innings.target != null && (
            <div>
              <span>Target</span>
              <strong>{innings.target}</strong>
            </div>
          )}
        </div>
      </Card>

      {scoringFinished ? (
        <Card className="scoring-ready-card">
          <h2>Scoring finished</h2>

          <p>
            This innings has reached a scoring limit.
            Innings completion will be handled separately.
          </p>
        </Card>
      ) : !hasPlayingXI ? (
        <Card className="scorer-lineup-required">
          <h2>Playing XI Required</h2>

          <p>
            Configure both team lineups before setting
            up the opening players.
          </p>

          <Link
            to={`/admin/matches/${matchId}/lineup`}
            className="btn btn--primary"
          >
            Configure Playing XI
          </Link>
        </Card>
      ) : setupRequired ? (
        hasOpeningCandidates ? (
          <OpeningPlayersForm
            battingPlayers={battingPlayers}
            bowlingPlayers={bowlingPlayers}
            submitting={submitting}
            needsRefresh={needsRefresh}
            onSubmit={(payload) =>
              onSetup(inningsId, payload)
            }
          />
        ) : (
          <Card className="scorer-lineup-required">
            <h2>Eligible players unavailable</h2>

            <p>
              At least two eligible batsmen and one
              eligible bowler are required.
            </p>
          </Card>
        )
      ) : (
        <>
          <section className="scorer-current-players-section">
            <h2>Current Players</h2>

            <div className="scorer-current-player-grid">
              <CurrentPlayer
                label="Striker"
                name={getPlayerName(
                  innings.currentStriker
                )}
              />

              <CurrentPlayer
                label="Non-Striker"
                name={getPlayerName(
                  innings.currentNonStriker
                )}
              />

              <CurrentPlayer
                label="Bowler"
                name={getPlayerName(
                  innings.currentBowler
                )}
              />
            </div>
          </section>

          {requiresBatsman || requiresBowler ? (
            <Card className="scorer-lineup-required">
              <h2>Player selection required</h2>

              {requiresBatsman && (
                <p>
                  A batsman must be selected before
                  the next delivery.
                </p>
              )}

              {requiresBowler && (
                <p>
                  A bowler must be selected before
                  the next delivery.
                </p>
              )}
            </Card>
          ) : (
            <>
              {!hasEligibleCurrentPlayers && (
                <Card className="scorer-lineup-required">
                  <h2>Player availability issue</h2>

                  <p>
                    One or more selected players are
                    no longer eligible. Refresh to
                    check the current state.
                  </p>
                </Card>
              )}

              <DeliveryControls
                disabled={!canRecordDelivery}
                submitting={submitting}
                onDelivery={(payload) =>
                  onDelivery(inningsId, payload)
                }
              />
            </>
          )}
        </>
      )}
    </section>
  );
}

export default LiveScoringConsole;