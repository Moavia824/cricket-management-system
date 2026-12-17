const mongoose = require("mongoose");
const { Schema } = mongoose;

const teamSchema = new Schema(
  {
    name: {
      type: String,
      required: true,
      trim: true,
      minlength: 3,
      maxlength: 100
    },
    shortName: {
      type: String,
      required: true,
      trim: true,
      uppercase: true,
      minlength: 2,
      maxlength: 8
    },
    tournament: {
      type: Schema.Types.ObjectId,
      ref: "Tournament",
      required: true
    },
    isDeleted: {
      type: Boolean,
      default: false
    }
  },
  {
    timestamps: true
  }
);

teamSchema.index(
  { name: 1, tournament: 1 },
  { unique: true }
);

teamSchema.index(
  { shortName: 1, tournament: 1 },
  { unique: true }
);

teamSchema.index({
  tournament: 1,
  isDeleted: 1
});

module.exports = mongoose.model("Team", teamSchema);
