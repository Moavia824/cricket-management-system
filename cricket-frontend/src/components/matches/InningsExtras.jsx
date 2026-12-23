import Card from '../common/Card';

import './Scorecard.css';

function InningsExtras({
  extras,
  didNotBat = [],
  inningsStatus,
}) {
  return (
    <Card className="scorecard-panel">

      <h3>Extras</h3>

      {extras ? (
        <div className="extras-grid">
          <div className="extras-item">
            <strong>{extras.total}</strong>
            <span>Total</span>
          </div>

          <div className="extras-item">
            <strong>{extras.wides}</strong>
            <span>Wides</span>
          </div>

          <div className="extras-item">
            <strong>{extras.noBalls}</strong>
            <span>No Balls</span>
          </div>

          <div className="extras-item">
            <strong>{extras.byes}</strong>
            <span>Byes</span>
          </div>

          <div className="extras-item">
            <strong>{extras.legByes}</strong>
            <span>Leg Byes</span>
          </div>
        </div>
      ) : (
        <p className="scorecard-muted">
          Extras data unavailable.
        </p>
      )}

      <div className="did-not-bat">
        <h3>
          {inningsStatus === 'IN_PROGRESS'
            ? 'Yet to Bat'
            : 'Did Not Bat'}
        </h3>

        {didNotBat.length > 0 ? (
          <div className="player-name-list">
            {didNotBat.map((player) => (
              <span
                key={player.playerId}
                className="player-name-chip"
              >
                {player.name}
              </span>
            ))}
          </div>
        ) : (
          <p className="scorecard-muted">
            No remaining players listed.
          </p>
        )}
      </div>
    </Card>
  );
}

export default InningsExtras;