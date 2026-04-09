const mongoose = require('mongoose');

const ReadingSchema = new mongoose.Schema({
  timestamp: {
    type: Date,
    default: Date.now
  },
  building: {
    type: String,
    required: true
  },
  room: {
    type: String,
    required: true
  },
  kw: {
    type: Number,
    required: true
  },
  voltage: {
    type: Number,
    default: 230
  },
  current: {
    type: Number
  },
  kwh: {
    type: Number
  },
  cost_inr: {
    type: Number
  },
  day_type: {
    type: String,
    enum: ["Weekday", "Weekend", "Holiday"],
    default: "Weekday"
  },
  anomaly_flag: {
    type: Number,
    default: 0
  }
});

module.exports = mongoose.model('Reading', ReadingSchema);