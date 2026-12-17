const mongoose = require("mongoose");
const { Schema } = mongoose;

const matchSchema = new Schema(
  {
    tournament: {
      type: Schema.Types.ObjectId,
      ref: "Tournament",
      required: true,
    },
    teamA: {
      type: Schema.Types.ObjectId,
      ref: "Team",
      required: true,
    },
    teamB: {
      type: Schema.Types.ObjectId,
      ref: "Team",
      required: true,
    },
    teamAPlayers: [
      {
        type: Schema.Types.ObjectId,
        ref: "Player",
      },
    ],
    teamBPlayers: [
      {
        type: Schema.Types.ObjectId,
        ref: "Player",
      },
    ],
    matchDate: {
      type: Date,
      required: true,
    },
    tossWinner: {
      type: Schema.Types.ObjectId,
      ref: "Team",
      default: null,
    },
    tossDecision: {
      type: String,
      enum: ["BAT", "BOWL"],
      default: null,
    },
    startedAt: {
      type: Date,
      default: null,
    },
    completedAt: {
      type: Date,
      default: null,
    },
    abandonedAt: {
  type: Date,
  default: null
},

abandonReason: {
  type: String,
  trim: true,
  maxlength: 200,
  default: null
},
    result: {
      type: new Schema(
        {
          type: {
            type: String,
            enum: ["WIN", "TIE"],
            required: true,
          },
          winnerTeam: {
            type: Schema.Types.ObjectId,
            ref: "Team",
            default: null,
          },
          margin: {
            type: Number,
            min: 0,
            default: 0,
          },
          marginType: {
            type: String,
            enum: ["RUNS", "WICKETS"],
            default: null,
          },
        },
        {
          _id: false,
        },
      ),
      default: null,
    },
    status: {
      type: String,
      trim: true,
      uppercase: true,
      enum: {
        values: ["SCHEDULED", "LIVE", "COMPLETED", "ABANDONED"],
        message: "{VALUE} is an invalid operational match state tracking token",
      },
      default: "SCHEDULED",
    },
    isDeleted: {
      type: Boolean,
      default: false,
    },
  },
  {
    timestamps: true,
  },
);

const Match = mongoose.model("Match", matchSchema);

matchSchema.index({
  tournament: 1,
  isDeleted: 1,
  status: 1
});

matchSchema.index({
  isDeleted: 1,
  status: 1,
  matchDate: 1
});

module.exports = Match;
