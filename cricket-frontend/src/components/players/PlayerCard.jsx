import { Link } from "react-router-dom";
import { UserRound } from "lucide-react";

import Card from "../common/Card";

import { formatPlayerRole } from "../../utils/cricketFormatters";

import "./PlayerCard.css";

function PlayerCard({ player, showTeam = true }) {
  return (
    <Card className="player-card">
      <div className="player-avatar">
        <UserRound size={28} aria-hidden="true" />
      </div>

      <h3 className="player-card-name">{player.name}</h3>

      <span className="player-role">{formatPlayerRole(player.role)}</span>

      {showTeam && player.team?._id && (
        <Link to={`/teams/${player.team._id}`} className="player-team-link">
          {player.team.name}
        </Link>
      )}

      {showTeam && player.team?.tournament?.name && (
        <p className="player-tournament-name">{player.team.tournament.name}</p>
      )}

      <Link
        to={`/players/${player._id}`}
        className="btn btn--secondary player-profile-link"
        aria-label={`View profile of ${player.name}`}
      >
        View Player
      </Link>
    </Card>
  );
}

export default PlayerCard;
