const mongoose = require('mongoose')
const ReadingSchema = new mongoose.Schema({
    building: {
        type: String,
        required: true
    },
    device: {
        type: String,
        default: 'main meter'
    },
    kw: {
        type: Number,
        required: true
    },
    kw: {
        type:Number,
        required: true
    },
    voltage:{
        type: Number,
        default: 230
    },
    current: {
        type: Number,
        required: true
    },
    timestamp: {
        type: Date,
        default: Date.now
    }
});

const Reading = mongoose.model('Reading', ReadingSchema);
module.exports = Reading;