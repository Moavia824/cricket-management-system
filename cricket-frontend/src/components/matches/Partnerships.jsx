import Card from '../common/Card';
import EmptyState from '../common/EmptyState';

import './Scorecard.css';

function PartnershipItem({ partnership }) {
  const {
    partnershipNumber,
    runs,
    legalBalls,
    extras,
    batsmen = [],
    status,
  } = partnership;

  const totalRuns = runs || 0;

  const getPercentage = (value) =>
    totalRuns > 0
      ? ((value || 0) / totalRuns) * 100
      : 0;

  return (
    <div className="partnership-item">
      <div className="partnership-header">
        <h4>Partnership {partnershipNumber}</h4>

        <span
          className={
            status === 'UNBROKEN'
              ? 'partnership-status partnership-status--unbroken'
              : 'partnership-status'
          }
        >
          {status === 'UNBROKEN' ? 'Unbroken' : 'Broken'}
        </span>
      </div>

      <div className="partnership-total">
        <strong>{totalRuns} runs</strong>
        <span>{legalBalls} legal balls</span>
      </div>

      <div
        className="partnership-bar"
        aria-label={`${totalRuns} partnership runs`}
        role="img"
      >
        {batsmen.map((player, index) => (
          <div
            key={player.playerId}
            className={
              index === 0
                ? 'contribution-primary'
                : 'contribution-secondary'
            }
            style={{
              width: `${getPercentage(player.runs)}%`,
            }}
          />
        ))}

        <div
          className="contribution-extras"
          style={{
            width: `${getPercentage(extras)}%`,
          }}
        />
      </div>

      <div className="partnership-contributions">
        {batsmen.map((player, index) => (
          <div
            key={player.playerId}
            className="contribution-player"
          >
            <span
              className={
                index === 0
                  ? 'contribution-dot contribution-primary'
                  : 'contribution-dot contribution-secondary'
              }
            />

            <div>
              <span>{player.name}</span>

              <strong>
                {player.runs} ({player.balls})
              </strong>
            </div>
          </div>
        ))}

        <div className="contribution-player">
          <span className="contribution-dot contribution-extras" />

          <div>
            <span>Extras</span>
            <strong>{extras}</strong>
          </div>
        </div>
      </div>
    </div>
  );
}

function Partnerships({ partnerships = [] }) {
  return (
    <Card className="scorecard-panel">
      <h3>Partnerships</h3>

      {partnerships.length === 0 ? (
        <EmptyState
          title="No partnerships recorded"
          message="Partnership statistics will appear here."
        />
      ) : (
        <div className="partnership-list">
          {partnerships.map((partnership) => (
            <PartnershipItem
              key={partnership.partnershipNumber}
              partnership={partnership}
            />
          ))}
        </div>
      )}
    </Card>
  );
}

export default Partnerships;