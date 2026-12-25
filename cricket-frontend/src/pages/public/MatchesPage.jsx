import { useState, useEffect } from "react";
import { Search } from "lucide-react";

import { usePublicMatches } from "../../hooks/usePublicLiveData";

import LiveRefreshStatus from "../../components/common/LiveRefreshStatus";

import Button from "../../components/common/Button";
import Loader from "../../components/common/Loader";
import ErrorState from "../../components/common/ErrorState";
import EmptyState from "../../components/common/EmptyState";
import MatchCard from "../../components/dashboard/MatchCard";

import "./MatchesPage.css";

const statusFilters = [
  { label: "All", value: "ALL" },
  { label: "Live", value: "LIVE" },
  { label: "Upcoming", value: "UPCOMING" },
  { label: "Completed", value: "COMPLETED" },
  { label: "Abandoned", value: "ABANDONED" },
];

function MatchesPage() {
  const {
    matches,
    loading,
    refreshing,
    error,
    staleError,
    lastUpdated,
    polling,
    refresh,
  } = usePublicMatches();

  const [status, setStatus] = useState("ALL");
  const [search, setSearch] = useState("");
  const [tournamentId, setTournamentId] = useState("ALL");

  const [currentTime, setCurrentTime] = useState(() => Date.now());

  useEffect(() => {
    const timer = setInterval(() => {
      setCurrentTime(Date.now());
    }, 60000);

    return () => clearInterval(timer);
  }, []);

  const tournaments = [
    ...new Map(
      matches
        .filter((match) => match.tournament?._id)
        .map((match) => [match.tournament._id, match.tournament]),
    ).values(),
  ];

  const searchTerm = search.trim().toLowerCase();

  const filteredMatches = matches.filter((match) => {
    const matchesStatus =
      status === "ALL" ||
      (status === "UPCOMING"
        ? match.status === "SCHEDULED" &&
          new Date(match.matchDate).getTime() >= currentTime
        : match.status === status);

    const matchesTournament =
      tournamentId === "ALL" || match.tournament?._id === tournamentId;

    const searchableText = [
      match.teamA?.name,
      match.teamA?.shortName,
      match.teamB?.name,
      match.teamB?.shortName,
      match.tournament?.name,
    ]
      .filter(Boolean)
      .join(" ")
      .toLowerCase();

    return (
      matchesStatus && matchesTournament && searchableText.includes(searchTerm)
    );
  });

  const resetFilters = () => {
    setStatus("ALL");
    setSearch("");
    setTournamentId("ALL");
  };

  return (
    <div className="matches-page">
      <header className="matches-heading">
        <h1>Matches</h1>

        <Button
          variant="secondary"
          onClick={refresh}
          disabled={loading || refreshing}
        >
          {refreshing ? "Refreshing..." : "Refresh"}
        </Button>
      </header>

      <LiveRefreshStatus
        lastUpdated={lastUpdated}
        polling={polling}
        refreshing={refreshing}
        staleError={staleError}
      />

      {loading ? (
        <Loader message="Fetching matches..." />
      ) : error ? (
        <ErrorState message={error} onRetry={refresh} />
      ) : (
        <>
          <div className="matches-filters">
            <div className="match-search">
              <Search size={20} aria-hidden="true" />

              <input
                type="search"
                aria-label="Search matches"
                placeholder="Search teams or tournaments..."
                value={search}
                onChange={(event) => setSearch(event.target.value)}
              />
            </div>

            <div className="status-filters">
              {statusFilters.map((filter) => (
                <Button
                  key={filter.value}
                  variant={status === filter.value ? "primary" : "secondary"}
                  aria-pressed={status === filter.value}
                  onClick={() => setStatus(filter.value)}
                >
                  {filter.label}
                </Button>
              ))}
            </div>

            <div className="tournament-filter">
              <label htmlFor="tournament-filter">Tournament</label>

              <select
                id="tournament-filter"
                value={tournamentId}
                onChange={(event) => setTournamentId(event.target.value)}
              >
                <option value="ALL">All Tournaments</option>

                {tournaments.map((tournament) => (
                  <option key={tournament._id} value={tournament._id}>
                    {tournament.name}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <p className="matches-count" role="status">
            Showing {filteredMatches.length} of {matches.length} matches
          </p>

          {filteredMatches.length === 0 ? (
            <div>
              <EmptyState
                title="No matches found"
                message="Try changing your search or filters."
              />

              <div className="reset-filters">
                <Button variant="secondary" onClick={resetFilters}>
                  Reset Filters
                </Button>
              </div>
            </div>
          ) : (
            <div className="matches-grid">
              {filteredMatches.map((match) => (
                <MatchCard key={match._id} match={match} showScores={false} />
              ))}
            </div>
          )}
        </>
      )}
    </div>
  );
}

export default MatchesPage;
