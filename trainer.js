const tf = require('@tensorflow/tfjs-node');
const Reading = require('../models/Reading');

async function trainModel() {
  // Fetch recent readings from DB
  const readings = await Reading.find().sort({ timestamp: 1 }).limit(500);

  // Example: use timestamp (hour of day) as input, kw as output
  const xs = tf.tensor1d(readings.map(r => new Date(r.timestamp).getHours()));
  const ys = tf.tensor1d(readings.map(r => r.kw));

  const model = tf.sequential();
  model.add(tf.layers.dense({ units: 16, activation: 'relu', inputShape: [1] }));
  model.add(tf.layers.dense({ units: 1 }));

  model.compile({ optimizer: 'adam', loss: 'meanSquaredError' });
  await model.fit(xs, ys, { epochs: 50 });

  return model;
}

module.exports = { trainModel };
