const mongoose = require('mongoose');
const fs = require('fs');
const csv = require('csv-parser');
const Reading = require('./models/Reading');
require('dotenv').config();

async function importCSV() {
  await mongoose.connect(process.env.MONGO_URI);
  console.log('Connected to MongoDB!');

  // Clear old CSV imported data (keep simulator data)
  await Reading.deleteMany({ source: 'csv' });
  console.log('Cleared old CSV data...');

  const rows = [];

  fs.createReadStream('./campus_energy_final.csv')
    .pipe(csv())
    .on('data', (row) => {
      rows.push({
        timestamp:    new Date(row.timestamp),
        building:     row.building,
        room:         row.room,
        kw:           parseFloat(row.kw),
        voltage:      parseFloat(row.voltage),
        current:      parseFloat(row.current),
        kwh:          parseFloat(row.kwh),
        cost_inr:     parseFloat(row.cost_inr),
        day_type:     row.day_type,
        anomaly_flag: parseInt(row.anomaly_flag),
        source:       'csv',
      });
    })
    .on('end', async () => {
      console.log(`Total rows to import: ${rows.length}`);

      // Import in batches of 1000
      const batchSize = 1000;
      for (let i = 0; i < rows.length; i += batchSize) {
        const batch = rows.slice(i, i + batchSize);
        await Reading.insertMany(batch);
        console.log(`Imported ${Math.min(i + batchSize, rows.length)} / ${rows.length}`);
      }

      console.log('✅ CSV import complete!');
      console.log(`Total imported: ${rows.length} readings`);
      mongoose.connection.close();
    });
}

importCSV().catch(console.error);
