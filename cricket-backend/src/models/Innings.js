
const mongoose = require("mongoose");
const { Schema } = mongoose;

const inningsSchema = new Schema(
  {
    match: {
      type: Schema.Types.ObjectId,
      ref: "Match",
      required: true
    },

    battingTeam: {
      type: Schema.Types.ObjectId,
      ref: "Team",
      required: true
    },

    bowlingTeam: {
      type: Schema.Types.ObjectId,
      ref: "Team",
      required: true
    },

    inningsNumber: {
      type: Number,
      required: true,
      enum: [1, 2]
    },

    oversLimit: {
      type: Number,
      required: true,
      min: 1,
      validate: Number.isInteger
    },

    totalRuns: {
      type: Number,
      default: 0,
      min: 0,
      validate: Number.isInteger
    },

    wickets: {
      type: Number,
      default: 0,
      min: 0,
      max: 10,
      validate: Number.isInteger
    },

    legalBalls: {
      type: Number,
      default: 0,
      min: 0,
      validate: Number.isInteger
    },

    extras: {
      type: Number,
      default: 0,
      min: 0,
      validate: Number.isInteger
    },

    target: {
      type: Number,
      default: null,
      min: 1,
      validate: {
        validator: (value) =>
          value === null || Number.isInteger(value),
        message: "Target must be a whole number"
      }
    },

    currentStriker: {
    type: Schema.Types.ObjectId,
    ref: "Player",
    default: null
},

currentNonStriker: {
    type: Schema.Types.ObjectId,
    ref: "Player",
    default: null
},

currentBowler: {
    type: Schema.Types.ObjectId,
    ref: "Player",
    default: null
},

dismissedPlayers: [{
    type: Schema.Types.ObjectId,
    ref: "Player"
}],

nextDeliverySequence: {
    type: Number,
    default: 1,
    min: 1,
    validate: Number.isInteger
},

    status: {
      type: String,
      enum: ["IN_PROGRESS", "COMPLETED", "ABANDONED"],
      default: "IN_PROGRESS"
    }
  },
  {
    timestamps: true
  }
);

inningsSchema.index(
  { match: 1, inningsNumber: 1 },
  { unique: true }
);

module.exports = mongoose.model("Innings", inningsSchema);
