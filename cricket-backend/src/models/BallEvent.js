
const mongoose = require("mongoose");
const { Schema } = mongoose;

// Reusable non-negative integer definition
const nonNegativeInteger = () => ({
  type: Number,
  default: 0,
  min: 0,
  validate: Number.isInteger,
});

// Extras sub-schema
const extrasSchema = new Schema(
  {
    wides: nonNegativeInteger(),
    noBalls: nonNegativeInteger(),
    byes: nonNegativeInteger(),
    legByes: nonNegativeInteger(),
  },
  {
    _id: false,
  }
);

// Wicket sub-schema
const wicketSchema = new Schema(
  {
    kind: {
      type: String,
      enum: [
        "BOWLED",
        "CAUGHT",
        "LBW",
        "RUN_OUT",
        "STUMPED",
        "HIT_WICKET",
      ],
      required: true,
    },

    playerOut: {
      type: Schema.Types.ObjectId,
      ref: "Player",
      required: true,
    },

    fielder: {
      type: Schema.Types.ObjectId,
      ref: "Player",
      default: null,
    },
  },
  {
    _id: false,
  }
);

// Main BallEvent schema
const ballEventSchema = new Schema(
  {
    innings: {
      type: Schema.Types.ObjectId,
      ref: "Innings",
      required: true,
    },

    sequence: {
      type: Number,
      required: true,
      min: 1,
      validate: Number.isInteger,
    },

    clientEventId: {
      type: String,
      required: true,
      trim: true,
      maxlength: 100,
    },

    legalBallsBefore: {
      type: Number,
      required: true,
      min: 0,
      validate: Number.isInteger,
    },

    striker: {
      type: Schema.Types.ObjectId,
      ref: "Player",
      required: true,
    },

    nonStriker: {
      type: Schema.Types.ObjectId,
      ref: "Player",
      required: true,
    },

    bowler: {
      type: Schema.Types.ObjectId,
      ref: "Player",
      required: true,
    },

    runsOffBat: nonNegativeInteger(),

    runsCompleted: nonNegativeInteger(),

    boundary: {
      type: Number,
      enum: [0, 4, 6],
      default: 0,
    },

    extras: {
      type: extrasSchema,
      default: () => ({}),
    },

    isLegalDelivery: {
      type: Boolean,
      required: true,
    },

    wicket: {
      type: wicketSchema,
      default: null,
    },

    isUndone: {
      type: Boolean,
      default: false,
    },

    undoneAt: {
      type: Date,
      default: null,
    },
  },
  {
    timestamps: true,
  }
);

// Prevent duplicate delivery sequence
ballEventSchema.index(
  { innings: 1, sequence: 1 },
  { unique: true }
);

// Prevent duplicate scoring requests
ballEventSchema.index(
  { innings: 1, clientEventId: 1 },
  { unique: true }
);

ballEventSchema.index({
  innings: 1,
  bowler: 1,
  isUndone: 1,
  isLegalDelivery: 1
});

module.exports = mongoose.model("BallEvent", ballEventSchema);
