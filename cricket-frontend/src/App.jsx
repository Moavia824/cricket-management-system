import { BrowserRouter, Routes, Route } from "react-router-dom";

import PublicLayout from "./layouts/PublicLayout";
import AdminLayout from "./layouts/AdminLayout";
import AdminDashboardPage from "./pages/admin/AdminDashboardPage";
import ScorerLayout from "./layouts/ScorerLayout";
import TeamsPage from "./pages/public/TeamsPage";
import TeamDetailsPage from "./pages/public/TeamDetailsPage";
import ManageTeamsPage from "./pages/admin/ManageTeamsPage";
import PlayersPage from "./pages/public/PlayersPage";
import PlayerDetailsPage from "./pages/public/PlayerDetailsPage";
import ManagePlayersPage from "./pages/admin/ManagePlayersPage";
import HomePage from "./pages/public/HomePage";
import MatchesPage from "./pages/public/MatchesPage";
import MatchDetailsPage from "./pages/public/MatchDetailsPage";
import ManageMatchesPage from "./pages/admin/ManageMatchesPage";
import MatchLineupPage from "./pages/admin/MatchLineupPage";
import TournamentsPage from "./pages/public/TournamentsPage";
import TournamentDetailsPage from "./pages/public/TournamentDetailsPage";
import ManageTournamentsPage from "./pages/admin/ManageTournamentsPage";
import PlaceholderPage from "./pages/PlaceholderPage";
import NotFoundPage from "./pages/NotFoundPage";

function App() {
  return (
    <BrowserRouter>
      <Routes>
        {/* Public Routes */}

        <Route element={<PublicLayout />}>
          <Route index element={<HomePage />} />

          <Route path="matches" element={<MatchesPage />} />

          <Route path="matches/:matchId" element={<MatchDetailsPage />} />

          <Route path="tournaments" element={<TournamentsPage />} />

          <Route
            path="tournaments/:tournamentId"
            element={<TournamentDetailsPage />}
          />

          <Route path="teams" element={<TeamsPage />} />

          <Route path="teams/:teamId" element={<TeamDetailsPage />} />

          <Route path="players" element={<PlayersPage />} />

          <Route path="players/:playerId" element={<PlayerDetailsPage />} />

          <Route path="*" element={<NotFoundPage />} />
        </Route>

        {/* Admin Routes */}

        <Route path="admin" element={<AdminLayout />}>
          <Route index element={<AdminDashboardPage />} />

          <Route path="tournaments" element={<ManageTournamentsPage />} />

          <Route path="teams" element={<ManageTeamsPage />} />

          <Route path="players" element={<ManagePlayersPage />} />

          <Route path="matches" element={<ManageMatchesPage />} />

          <Route path="matches" element={<ManageMatchesPage />} />

          <Route path="matches/:matchId/lineup" element={<MatchLineupPage />} />

          <Route path="*" element={<NotFoundPage />} />
        </Route>

        {/* Scorer Routes */}

        <Route path="scorer" element={<ScorerLayout />}>
          <Route index element={<PlaceholderPage title="Scorer Dashboard" />} />

          <Route
            path="matches"
            element={<PlaceholderPage title="Select Match" />}
          />

          <Route
            path="matches/:matchId"
            element={<PlaceholderPage title="Live Scoring Console" />}
          />

          <Route path="*" element={<NotFoundPage />} />
        </Route>
      </Routes>
    </BrowserRouter>
  );
}

export default App;
