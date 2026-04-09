const express = require('express');
const cors = require('cors');
const dotenv = require('dotenv');

const connectDB = require('./config/db');
const readingsRouter = require('./routes/readings');

dotenv.config();
connectDB();

const app = express();

// Middleware
app.use(cors());
app.use(express.json());

// Routes
app.use('/api/readings', readingsRouter);

app.get('/', (req, res) => {
  res.json({
    endpoints: [
      'GET /api/readings',
      'GET /api/readings/building/:id',
      'POST /api/readings',
      'GET /api/readings/forecast'
    ]
  });
});

// Server
const PORT = process.env.PORT || 5000;

app.listen(PORT, () => {
  console.log(`Server running on http://localhost:${PORT}`);
});
