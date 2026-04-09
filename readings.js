const express = require('express');
const router = express.Router();

const Reading = require('../models/Reading');

// GET - fetch latest 100 readings
router.get('/', async (req, res) => {
  try {
    const readings = await Reading.find()
      .sort({ timestamp: -1 })
      .limit(100);

    res.json({ success: true, data: readings });
  } catch (error) {
    res.status(500).json({
      success: false,
      error: error.message
    });
  }
});

// GET - fetch readings by building
router.get('/building/:id', async (req, res) => {
  try {
    const readings = await Reading.find({
      building: req.params.id
    })
      .sort({ timestamp: -1 })
      .limit(50);

    res.json({
      success: true,
      data: readings
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      error: error.message
    });
  }
});

// POST - save readings
router.post('/', async (req, res) => {
  try {
    const reading = await Reading.create(req.body);

    res.status(201).json({
      success: true,
      data: reading
    });
  } catch (error) {
    res.status(400).json({
      success: false,
      error: error.message
    });
  }
});

// NEW FORECAST ROUTE (global campus load)
const { trainModel } = require('../ml/trainer');
const { predict } = require('../ml/predictor');

router.get('/forecast', async (req, res) => {
  try {
    const model = await trainModel();
    // Forecast for next 6 hours (global campus load)
    const futureHours = [23, 0, 1, 2, 3, 4];
    const results = await predict(model, futureHours);

    res.json({ success: true, futureHours, forecastKW: results });
  } catch (err) {
    res.status(500).json({ success: false, error: err.message });
  }
});

module.exports = router;
