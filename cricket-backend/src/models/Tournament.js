const mongoose = require('mongoose');

// Destructuring Schema from mongoose for cleaner code
const { Schema } = mongoose;

const tournamentSchema = new Schema(
  {
    name: {
      type: String,
      required: [true, 'Tournament name is required'],
      trim: true,
      minlength: [3, 'Tournament name must be at least 3 characters long'],
      maxlength: [100, 'Tournament name cannot exceed 100 characters'],
    },
    format: {
      type: String,
      required: [true, 'Tournament format is required'],
      trim: true,
      enum: {
        values: ['T20', 'ODI', 'Test', 'Custom'],
        message: '{VALUE} is not a supported cricket format'
      }
    },
    overs: {
      type: Number,
      required: [true, 'Number of overs is required'],
      min: [1, 'A match must have at least 1 over'],
    },
    startDate: {
      type: Date,
      required: [true, 'Start date is required']
    },
    endDate: {
      type: Date,
      required: [true, 'End date is required']
    },
    status: {
      type: String,
      trim: true,
      enum: {
        values: ['UPCOMING', 'LIVE', 'COMPLETED', 'CANCELLED'],
        message: '{VALUE} is an invalid operational tournament status'
      },
      default: 'UPCOMING' 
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

tournamentSchema.index({
  isDeleted: 1,
  status: 1,
  startDate: 1,
  _id: 1
});

const Tournament = mongoose.model('Tournament', tournamentSchema);

module.exports = Tournament;