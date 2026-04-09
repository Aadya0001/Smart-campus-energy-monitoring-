const mongoose = require('mongoose');
const Reading = require('./models/Reading');
require('dotenv').config();

const campus = {
  "Block A": ["Class 1", "Class 2", "Class 3", "Lab", "Moot Court"],
  "Block B": ["Class 1", "Class 2", "Class 3", "Lab", "KEIC"],
  "Block C": ["Class 1", "Class 2", "Class 3", "Lab", "Cafeteria"],
  "Block D": ["Class 1", "Class 2", "Class 3", "Lab"],
};

const RATE_PER_KWH = 8.0;

// ─── HELPERS ─────────────────────────────────────────────────────────────
function getDayType() {
  const day = new Date().getDay();
  return (day === 0 || day === 6) ? "Weekend" : "Weekday";
}

function round(base) {
  return parseFloat((base + (Math.random() - 0.5) * 2).toFixed(2));
}

function getLoad(room, hour, dayType) {
  if (hour < 6 || hour > 21) {
    if (room === "Lab") return round(2.5);
    if (room === "Cafeteria") return round(1.0);
    return round(1.5);
  }

  if (dayType !== "Weekday") {
    if (room === "Lab") return round(4.0);
    if (room === "Cafeteria") return round(6.0);
    if (room === "Moot Court" || room === "KEIC") return round(3.0);
    return round(3.0);
  }

  if (["Class 1", "Class 2", "Class 3"].includes(room)) {
    if (hour >= 9 && hour <= 17)
      return round(Math.random() > 0.3 ? 22 : 3);

    if ((hour >= 7 && hour <= 9) || (hour >= 17 && hour <= 20))
      return round(8);

    return round(3);
  }

  if (room === "Lab") {
    if (hour >= 9 && hour <= 18) return round(32);
    if ((hour >= 7 && hour <= 9) || (hour >= 18 && hour <= 21))
      return round(12);
    return round(4);
  }

  if (room === "Moot Court") {
    if (hour >= 10 && hour <= 17) return round(18);
    if ((hour >= 8 && hour <= 10) || (hour >= 17 && hour <= 20))
      return round(8);
    return round(2);
  }

  if (room === "KEIC") {
    if (hour >= 8 && hour <= 20) return round(22);
    return round(3);
  }

  if (room === "Cafeteria") {
    if (hour >= 7 && hour <= 9) return round(25);
    if (hour >= 12 && hour <= 14) return round(30);
    if (hour >= 17 && hour <= 19) return round(22);
    if ((hour >= 9 && hour <= 12) || (hour >= 14 && hour <= 17))
      return round(10);
    return round(3);
  }

  return round(5);
}

function getAnomalyFlag(kw, room, hour, dayType) {
  if ((hour < 6 || hour > 21) && kw > 5) return 1;
  if (["Class 1", "Class 2", "Class 3"].includes(room) && kw > 28) return 1;
  if (dayType === "Holiday" && kw > 15) return 1;
  if (Math.random() < 0.02) return 1;
  return 0;
}

// ─── MAIN SIMULATOR ──────────────────────────────────────────────────────
async function startSimulator() {
  await mongoose.connect(process.env.MONGO_URI);

  console.log('✅ Simulator connected to MongoDB!');
  console.log('📡 Sending live readings every 10 seconds...');

  setInterval(async () => {
    const now = new Date();
    const hour = now.getHours();
    const dayType = getDayType();

    for (const [building, rooms] of Object.entries(campus)) {
      for (const room of rooms) {
        const kw = getLoad(room, hour, dayType);
        const voltage = 230;
        const current = parseFloat((kw * 1000 / voltage).toFixed(2));
        const kwh = kw;
        const cost_inr = parseFloat((kwh * RATE_PER_KWH).toFixed(2));
        const anomaly_flag = getAnomalyFlag(kw, room, hour, dayType);

        await Reading.create({
          timestamp: now,
          building,
          room,
          kw,
          voltage,
          current,
          kwh,
          cost_inr,
          day_type: dayType,
          anomaly_flag,
          source: 'simulator',
        });
      }
    }

    console.log(
      `[${now.toLocaleTimeString()}] ✅ Live readings saved for all buildings!`
    );
  }, 10000);
}

startSimulator();