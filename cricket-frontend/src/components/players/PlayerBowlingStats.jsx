import StatCard from '../common/StatCard';

import { formatRate } from '../../utils/cricketFormatters';

function PlayerBowlingStats({ stats }) {
  const statistics = [
    {
      label: 'Total Wickets',
      value: stats.totalWickets,
      highlight: true,
    },
    {
      label: 'Best Bowling',
      value: stats.bestBowling,
      highlight: true,
    },
    {
      label: 'Bowling Average',
      value: formatRate(stats.bowlingAverage),
    },
    {
      label: 'Economy Rate',
      value: formatRate(stats.economyRate),
    },
    {
      label: 'Bowling Strike Rate',
      value: formatRate(stats.bowlingStrikeRate),
    },
    {
      label: 'Innings Bowled',
      value: stats.inningsBowled,
    },
    {
      label: 'Overs Bowled',
      value: stats.oversBowled,
    },
    {
      label: 'Legal Balls',
      value: stats.legalBalls,
    },
    {
      label: 'Runs Conceded',
      value: stats.runsConceded,
    },
    {
      label: 'Maidens',
      value: stats.maidens,
    },
    {
      label: 'Wides',
      value: stats.wides,
    },
    {
      label: 'No Balls',
      value: stats.noBalls,
    },
    {
      label: 'Five-Wicket Hauls',
      value: stats.fiveWicketHauls,
    },
  ];

  return (
    <section className="player-profile-section">
      <h2>Bowling Performance</h2>

      {stats.inningsBowled === 0 && (
        <p className="player-stats-note">
          No completed bowling innings recorded.
        </p>
      )}

      <div className="player-statistics-grid">
        {statistics.map((statistic) => (
          <StatCard
            key={statistic.label}
            {...statistic}
          />
        ))}
      </div>
    </section>
  );
}

export default PlayerBowlingStats;