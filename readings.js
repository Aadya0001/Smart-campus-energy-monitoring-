const express = require('express');
const router = express.Router();
const Reading = require('../models/Reading');

//GET - fetch latest 100 readings
router.get('/' , async (req, res) => {
    try{
        const readings =  await Reading.find()
        .sort({ timestamp: -1 })
        .limit(100);
        res.json({success: true, data: readings })
    }catch(error) {
        res.status(500).json({ success: false, error: error.message });
    }
});

//get- fetch readings by buildings 
router.get('/building/:id', async(req, res) => {
    try{
        const readings = await Reading.find({ building: req.params.id })
        .sort({ timestamp: -1})
        .limit(50);
        res.json({ success: true, data: readings });
    }catch (error) {
        res.status(500).json({success: false, error: error.message });
    }
});

//post: to save readings 
router.post('/' , async (req, res) => {
    try{
        const reading = await Reading.create(req.body);
        res.status(201).json({ success: true, data: reading });
    }catch(error){
        res.status(400).json({ success: false, error: error.message });
    }
});
module.exports = router; 