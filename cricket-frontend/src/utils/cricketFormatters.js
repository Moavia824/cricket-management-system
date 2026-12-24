export const formatScore = (innings) => {
  if (!innings) return '—';

  return `${innings.totalRuns}/${innings.wickets}`;
};

export const formatMatchDate = (value) => {
  if (!value) return 'Date unavailable';

  const date = new Date(value);

  if (Number.isNaN(date.getTime())) {
    return 'Date unavailable';
  }

  return new Intl.DateTimeFormat('en-IN', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
    timeZoneName: 'short',
  }).format(date);
};

export const formatMatchResult = (result) => {
  if (!result) return 'Result unavailable';

  if (result.type === 'TIE') {
    return 'Match tied';
  }

  if (result.type === 'WIN') {
    const winner = result.winnerTeam?.name;

    if (!winner) return 'Winner unavailable';

    const margin = result.margin;

    const unit =
      result.marginType === 'WICKETS'
        ? margin === 1 ? 'wicket' : 'wickets'
        : margin === 1 ? 'run' : 'runs';

    return `${winner} won by ${margin} ${unit}`;
  }

  return 'Result unavailable';
};

export const formatTournamentDate = (value) => {
  if (!value) return 'Date unavailable';

  const date = new Date(value);

  if (Number.isNaN(date.getTime())) {
    return 'Date unavailable';
  }

  return new Intl.DateTimeFormat('en-IN', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    timeZone: 'UTC',
  }).format(date);
};

export const formatRate = (value) => {
  if (typeof value !== 'number' || !Number.isFinite(value)) {
    return '—';
  }

  return value.toFixed(2);
};

export const formatDismissal = (player) => {
  if (!player.isOut) {
    return 'Not out';
  }

  const dismissal = player.dismissal;

  if (!dismissal) {
    return 'Out';
  }

  const bowler = dismissal.bowler || 'Unknown bowler';
  const fielder = dismissal.fielder || 'Unknown fielder';

  switch (dismissal.kind) {
    case 'BOWLED':
      return `b ${bowler}`;

    case 'CAUGHT':
      return `c ${fielder} b ${bowler}`;

    case 'LBW':
      return `lbw b ${bowler}`;

    case 'STUMPED':
      return `st ${fielder} b ${bowler}`;

    case 'HIT_WICKET':
      return `hit wicket b ${bowler}`;

    default:
      return 'Out';
  }
};

export const formatPlayerRole = (role) => {
  const roleLabels = {
    BATSMAN: 'Batsman',
    BOWLER: 'Bowler',
    ALL_ROUNDER: 'All-Rounder',
    WICKET_KEEPER: 'Wicket Keeper',
  };

  return roleLabels[role] || 'Unknown Role';
};

export const PLAYER_ROLES = [
  'BATSMAN',
  'BOWLER',
  'ALL_ROUNDER',
  'WICKET_KEEPER',
];