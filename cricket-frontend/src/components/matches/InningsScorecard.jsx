import { useState } from 'react';

import Button from '../common/Button';
import EmptyState from '../common/EmptyState';
import StatusBadge from '../common/StatusBadge';

import BattingScorecard from './BattingScorecard';
import BowlingScorecard from './BowlingScorecard';
import InningsExtras from './InningsExtras';
import FallOfWickets from './FallOfWickets';
import Partnerships from './Partnerships';

import { formatScore } from '../../utils/cricketFormatters';

import './Scorecard.css';

function InningsScorecard({ innings }) {
  const [selectedInningsId, setSelectedInningsId] =
    useState(null);

  const selectedInnings =
    innings.find(
      (item) => item.inningsId === selectedInningsId
    ) || innings[0];

  if (!selectedInnings) {
    return (
      <section className="innings-scorecard">
        <h2>Scorecard</h2>

        <EmptyState
          title="Scorecard unavailable"
          message="The scorecard will appear when innings data is recorded."
        />
      </section>
    );
  }

  return (
    <section className="innings-scorecard">
      <h2>Scorecard</h2>

      {/* Innings Switcher */}

      <div
        className="innings-switcher"
        role="group"
        aria-label="Select innings"
      >
        {innings.map((item) => {
          const isActive =
            item.inningsId === selectedInnings.inningsId;

          return (
            <Button
              key={item.inningsId}
              variant={isActive ? 'primary' : 'secondary'}
              aria-pressed={isActive}
              onClick={() =>
                setSelectedInningsId(item.inningsId)
              }
            >
              {item.battingTeam?.shortName ||
                `Innings ${item.inningsNumber}`}

              {' Innings'}
            </Button>
          );
        })}
      </div>

      {/* Selected Innings Summary */}

      <div className="selected-innings-header">
        <div>
          <h3>{selectedInnings.battingTeam?.name}</h3>

          <strong>
            {formatScore(selectedInnings)}
          </strong>

          <p>
            {selectedInnings.overs} /{' '}
            {selectedInnings.oversLimit} overs
          </p>
        </div>

        <StatusBadge status={selectedInnings.status} />
      </div>

      {/* Batting Scorecard */}

      <BattingScorecard
        batting={selectedInnings.batting || []}
      />

      {/* Extras and Remaining Batsmen */}

      <InningsExtras
        extras={selectedInnings.extras}
        didNotBat={selectedInnings.didNotBat || []}
        inningsStatus={selectedInnings.status}
      />

      {/* Bowling Scorecard */}

      <BowlingScorecard
        bowling={selectedInnings.bowling || []}
      />

      {/* Fall of Wickets */}

      <FallOfWickets
        wickets={selectedInnings.fallOfWickets || []}
      />

      {/* Partnership Analytics */}

      <Partnerships
        partnerships={selectedInnings.partnerships || []}
      />
    </section>
  );
}

export default InningsScorecard;