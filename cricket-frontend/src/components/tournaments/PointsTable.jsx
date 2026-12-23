import { Link } from 'react-router-dom';

import usePointsTable from '../../hooks/usePointsTable';

import Card from '../common/Card';
import Loader from '../common/Loader';
import ErrorState from '../common/ErrorState';
import EmptyState from '../common/EmptyState';

import './PointsTable.css';

function formatNetRunRate(value) {
  if (!Number.isFinite(value)) {
    return '—';
  }

  if (value > 0) {
    return `+${value.toFixed(3)}`;
  }

  return value.toFixed(3);
}

function getNetRunRateClass(value) {
  if (value > 0) {
    return 'nrr-positive';
  }

  if (value < 0) {
    return 'nrr-negative';
  }

  return 'nrr-neutral';
}

function PointsTable({ tournamentId }) {
  const {
    pointsTable,
    loading,
    error,
    refresh,
  } = usePointsTable(tournamentId);

  return (
    <section className="tournament-section">
      <h2>Points Table</h2>

      {loading ? (
        <Loader message="Fetching points table..." />
      ) : error ? (
        <ErrorState
          message={error}
          onRetry={refresh}
        />
      ) : pointsTable.length === 0 ? (
        <EmptyState
          title="No standings available"
          message="Standings will appear when teams are registered."
        />
      ) : (
        <Card className="points-table-card">
          <div
            className="points-table-scroll"
            role="region"
            aria-label="Tournament standings"
            tabIndex={0}
          >
            <table
              className="points-table"
              aria-label="Tournament points table"
            >
              <thead>
                <tr>
                  <th scope="col">Pos</th>
                  <th scope="col">Team</th>
                  <th scope="col">P</th>
                  <th scope="col">W</th>
                  <th scope="col">L</th>
                  <th scope="col">T</th>
                  <th scope="col">NR</th>
                  <th scope="col">NRR</th>
                  <th scope="col">Pts</th>
                </tr>
              </thead>

              <tbody>
                {pointsTable.map((team) => (
                  <tr key={team.teamId}>
                    <td>{team.rank}</td>

                    <th
                      scope="row"
                      className="points-team-cell"
                    >
                      {team.isDeleted ? (
                        <span>{team.name}</span>
                      ) : (
                        <Link
                          to={`/teams/${team.teamId}`}
                          className="points-team-link"
                        >
                          {team.name}
                        </Link>
                      )}

                      {team.isDeleted && (
                        <span className="points-team-history">
                          Archived
                        </span>
                      )}
                    </th>

                    <td>{team.played}</td>
                    <td>{team.won}</td>
                    <td>{team.lost}</td>
                    <td>{team.tied}</td>
                    <td>{team.noResult}</td>

                    <td
                      className={getNetRunRateClass(
                        team.netRunRate
                      )}
                    >
                      {formatNetRunRate(team.netRunRate)}
                    </td>

                    <td className="points-value">
                      {team.points}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div className="points-table-legend">
            <p>
              <strong>Scoring:</strong> Win = 2,
              Tie / No Result = 1, Loss = 0
            </p>

            <p>
              P: Played · W: Won · L: Lost ·
              T: Tied · NR: No Result ·
              NRR: Net Run Rate · Pts: Points
            </p>

            <p>
              — indicates that Net Run Rate
              is not yet available.
            </p>
          </div>
        </Card>
      )}
    </section>
  );
}

export default PointsTable;