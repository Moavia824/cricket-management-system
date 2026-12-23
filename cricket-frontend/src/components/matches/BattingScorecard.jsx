import Card from "../common/Card";
import EmptyState from "../common/EmptyState";
import { Link } from "react-router-dom";

import { formatDismissal, formatRate } from "../../utils/cricketFormatters";

import "./Scorecard.css";

function BattingScorecard({ batting }) {
  return (
    <Card className="scorecard-panel">
      <h3>Batting</h3>

      {batting.length === 0 ? (
        <EmptyState
          title="No batting statistics"
          message="Batting records will appear when available."
        />
      ) : (
        <div
          className="scorecard-table-wrapper"
          role="region"
          aria-label="Batting scorecard table"
          tabIndex={0}
        >
          <table className="scorecard-table">
            <thead>
              <tr>
                <th scope="col">Batter</th>
                <th scope="col">R</th>
                <th scope="col">B</th>
                <th scope="col">4s</th>
                <th scope="col">6s</th>
                <th scope="col">SR</th>
              </tr>
            </thead>

            <tbody>
              {batting.map((player) => (
                <tr key={player.playerId}>
                  <th scope="row">
                    <Link
                      to={`/players/${player.playerId}`}
                      className="scorecard-player scorecard-player-link"
                    >
                      {player.name}
                    </Link>

                    <span className="dismissal-text">
                      {formatDismissal(player)}
                    </span>
                  </th>

                  <td className="highlight-stat">{player.runs}</td>

                  <td>{player.balls}</td>
                  <td>{player.fours}</td>
                  <td>{player.sixes}</td>
                  <td>{formatRate(player.strikeRate)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </Card>
  );
}

export default BattingScorecard;
