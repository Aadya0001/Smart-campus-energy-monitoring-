const tf = require('@tensorflow/tfjs-node');

async function predict(model, futureHours) {
  // Convert future hours into tensor
  const xs = tf.tensor1d(futureHours);

  // Run predictions
  const preds = model.predict(xs);

  // Convert predictions back to plain JS array
  const forecast = preds.arraySync();

  // Return as a simple array of campus-wide load values
  return forecast;
}

module.exports = { predict };
