import Card from '../common/Card';
import EmptyState from '../common/EmptyState';

import './Scorecard.css';

function FallOfWickets({ wickets = [] }) {
  return (
    <Card className="scorecard-panel">
      <h3>Fall of Wickets</h3>

      {wickets.length === 0 ? (
        <EmptyState
          title="No wickets recorded"
          message="Dismissals will appear here."
        />
      ) : (
        <div className="wicket-list">
          {wickets.map((wicket) => (
            <div
              key={wicket.deliverySequence}
              className="wicket-item"
            >
              <div className="wicket-score">
                {wicket.score}/{wicket.wicketNumber}
              </div>

              <div className="wicket-details">
                <strong>{wicket.playerName}</strong>

                <span>
                  {wicket.wicketType
                    .replaceAll('_', ' ')
                    .toLowerCase()}
                </span>
              </div>

              <span className="wicket-overs">
                {wicket.overs} ov
              </span>
            </div>
          ))}
        </div>
      )}
    </Card>
  );
}

export default FallOfWickets;