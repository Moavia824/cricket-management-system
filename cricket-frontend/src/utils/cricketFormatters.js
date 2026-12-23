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