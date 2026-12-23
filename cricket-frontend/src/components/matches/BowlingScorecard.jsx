import Card from "../common/Card";
import EmptyState from "../common/EmptyState";
import { Link } from "react-router-dom";
import { formatRate } from "../../utils/cricketFormatters";

import "./Scorecard.css";

function BowlingScorecard({ bowling }) {
  return (
    <Card className="scorecard-panel">
      <h3>Bowling</h3>

      {bowling.length === 0 ? (
        <EmptyState
          title="No bowling statistics"
          message="Bowling records will appear when available."
        />
      ) : (
        <div
          className="scorecard-table-wrapper"
          role="region"
          aria-label="Bowling scorecard table"
          tabIndex={0}
        >
          <table className="scorecard-table">
            <thead>
              <tr>
                <th scope="col">Bowler</th>
                <th scope="col">O</th>
                <th scope="col">M</th>
                <th scope="col">R</th>
                <th scope="col">W</th>
                <th scope="col">WD</th>
                <th scope="col">NB</th>
                <th scope="col">ECO</th>
              </tr>
            </thead>

            <tbody>
              {bowling.map((player) => (
                <tr key={player.playerId}>
                  <th scope="row">
                    <Link
                      to={`/players/${player.playerId}`}
                      className="scorecard-player scorecard-player-link"
                    >
                      {player.name}
                    </Link>
                  </th>

                  <td>{player.overs}</td>
                  <td>{player.maidens}</td>
                  <td>{player.runs}</td>

                  <td className="highlight-stat">{player.wickets}</td>

                  <td>{player.wides}</td>
                  <td>{player.noBalls}</td>
                  <td>{formatRate(player.economy)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </Card>
  );
}

export default BowlingScorecard;
