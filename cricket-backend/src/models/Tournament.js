const mongoose = require("mongoose");

// Destructuring Schema from mongoose for cleaner code
const { Schema } = mongoose;

const tournamentSchema = new Schema(
  {
    name: {
      type: String,
      required: [true, "Tournament name is required"],
      trim: true,
      minlength: [3, "Tournament name must be at least 3 characters long"],
      maxlength: [100, "Tournament name cannot exceed 100 characters"],
    },
    format: {
      type: String,
      required: [true, "Tournament format is required"],
      trim: true,
      enum: {
        values: ["T20", "ODI", "Custom"],
        message: "{VALUE} is not a supported cricket format",
      },
    },
    overs: {
      type: Number,

      required: [true, "Number of overs is required"],

      min: [1, "Minimum 1 over is required"],

      max: [50, "Maximum 50 overs are allowed"],

      validate: {
        validator: Number.isInteger,
        message: "Overs must be a whole number",
      },
    },
    startDate: {
      type: Date,
      required: [true, "Start date is required"],
    },
    endDate: {
      type: Date,
      required: [true, "End date is required"],
    },
    completedAt: {
  type: Date,
  default: null
},
    status: {
      type: String,
      trim: true,
      enum: {
        values: ["UPCOMING", "LIVE", "COMPLETED", "CANCELLED"],
        message: "{VALUE} is an invalid operational tournament status",
      },
      default: "UPCOMING",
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


tournamentSchema.pre("validate", function () {

  // 1. Format and overs consistency

  if (this.format === "T20" && this.overs !== 20) {
    this.invalidate(
      "overs",
      "T20 tournaments must have exactly 20 overs"
    );
  }

  if (this.format === "ODI" && this.overs !== 50) {
    this.invalidate(
      "overs",
      "ODI tournaments must have exactly 50 overs"
    );
  }

  // 2. Validate start and end dates

  const validStartDate =
    this.startDate instanceof Date &&
    !Number.isNaN(this.startDate.getTime());

  const validEndDate =
    this.endDate instanceof Date &&
    !Number.isNaN(this.endDate.getTime());

  if (
    validStartDate &&
    validEndDate &&
    this.endDate <= this.startDate
  ) {
    this.invalidate(
      "endDate",
      "End date must be after start date"
    );
  }

  // 3. Prevent new or rescheduled tournaments
  // from starting in the past

  if (
    validStartDate &&
    (this.isNew || this.isModified("startDate"))
  ) {

    const today = new Date();

    today.setUTCHours(0, 0, 0, 0);

    if (this.startDate < today) {
      this.invalidate(
        "startDate",
        "Start date cannot be in the past"
      );
    }
  }
});


tournamentSchema.index({
  isDeleted: 1,
  status: 1,
  startDate: 1,
  _id: 1,
});

const Tournament = mongoose.model("Tournament", tournamentSchema);

module.exports = Tournament;
