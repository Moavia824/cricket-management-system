import StatCard from '../common/StatCard';

import { formatRate } from '../../utils/cricketFormatters';

function PlayerBattingStats({ stats }) {
  const statistics = [
    {
      label: 'Total Runs',
      value: stats.totalRuns,
      highlight: true,
    },
    {
      label: 'Highest Score',
      value: stats.highestScore,
      highlight: true,
    },
    {
      label: 'Batting Average',
      value: formatRate(stats.battingAverage),
    },
    {
      label: 'Strike Rate',
      value: formatRate(stats.strikeRate),
    },
    {
      label: 'Innings Played',
      value: stats.inningsPlayed,
    },
    {
      label: 'Balls Faced',
      value: stats.ballsFaced,
    },
    {
      label: 'Not Outs',
      value: stats.notOuts,
    },
    {
      label: 'Dismissals',
      value: stats.dismissals,
    },
    {
      label: 'Fours',
      value: stats.fours,
    },
    {
      label: 'Sixes',
      value: stats.sixes,
    },
    {
      label: 'Fifties',
      value: stats.fifties,
    },
    {
      label: 'Hundreds',
      value: stats.hundreds,
    },
    {
      label: 'Ducks',
      value: stats.ducks,
    },
  ];

  return (
    <section className="player-profile-section">
      <h2>Batting Performance</h2>

      {stats.inningsPlayed === 0 && (
        <p className="player-stats-note">
          No completed batting innings recorded.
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

export default PlayerBattingStats;