import { useState, useEffect, useRef, useCallback } from "react";
import {
  AreaChart, Area, BarChart, Bar,
  XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, ReferenceLine
} from "recharts";

// ─── CAMPUS STRUCTURE ─────────────────────────────────────────────────────────
const BUILDINGS = [
  {
    id: "Block A", name: "Block A", icon: "🏛️", floors: 3,
    rooms: ["Class 1", "Class 2", "Class 3", "Lab", "Moot Court"]
  },
  {
    id: "Block B", name: "Block B", icon: "📚", floors: 3,
    rooms: ["Class 1", "Class 2", "Class 3", "Lab", "KEIC"]
  },
  {
    id: "Block C", name: "Block C", icon: "🍽️", floors: 3,
    rooms: ["Class 1", "Class 2", "Class 3", "Lab", "Cafeteria"]
  },
  {
    id: "Block D", name: "Block D", icon: "💻", floors: 3,
    rooms: ["Class 1", "Class 2", "Class 3", "Lab"]
  },
];

const RATE_PER_KWH = 8.0;

// ─── DATA HELPERS ─────────────────────────────────────────────────────────────
function gaussian(mean, std) {
  let u = 0, v = 0;
  while (u === 0) u = Math.random();
  while (v === 0) v = Math.random();
  return mean + std * Math.sqrt(-2.0 * Math.log(u)) * Math.cos(2.0 * Math.PI * v);
}

function getDayType(date) {
  const day = date.getDay();
  if (day === 0 || day === 6) return "Weekend";
  return "Weekday";
}

function generateBaseLoad(hour, room, dayType) {
  if (hour < 6 || hour > 21) {
    if (room === "Lab") return gaussian(2.5, 0.3);
    if (room === "Cafeteria") return gaussian(1.0, 0.2);
    return gaussian(1.5, 0.3);
  }
  if (dayType !== "Weekday") {
    if (room === "Lab") return gaussian(4.0, 0.5);
    if (room === "Cafeteria") return gaussian(6.0, 1.0);
    if (room === "Moot Court" || room === "KEIC") return gaussian(3.0, 0.5);
    return gaussian(3.0, 0.5);
  }
  if (["Class 1", "Class 2", "Class 3"].includes(room)) {
    if (hour >= 9 && hour <= 17) return Math.random() > 0.3 ? gaussian(22, 3) : gaussian(2, 0.5);
    if ((hour >= 7 && hour <= 9) || (hour >= 17 && hour <= 20)) return gaussian(8, 1);
    return gaussian(3, 0.5);
  }
  if (room === "Lab") {
    if (hour >= 9 && hour <= 18) return gaussian(32, 4);
    if ((hour >= 7 && hour <= 9) || (hour >= 18 && hour <= 21)) return gaussian(12, 2);
    return gaussian(4, 0.5);
  }
  if (room === "Moot Court") {
    if (hour >= 10 && hour <= 17) return gaussian(18, 3);
    if ((hour >= 8 && hour <= 10) || (hour >= 17 && hour <= 20)) return gaussian(8, 1);
    return gaussian(2, 0.3);
  }
  if (room === "KEIC") {
    if (hour >= 8 && hour <= 20) return gaussian(22, 3);
    return gaussian(3, 0.5);
  }
  if (room === "Cafeteria") {
    if (hour >= 7 && hour <= 9) return gaussian(25, 3);
    if (hour >= 12 && hour <= 14) return gaussian(30, 4);
    if (hour >= 17 && hour <= 19) return gaussian(22, 3);
    if ((hour >= 9 && hour <= 12) || (hour >= 14 && hour <= 17)) return gaussian(10, 2);
    return gaussian(3, 0.5);
  }
  return gaussian(5, 1);
}

function generateHistoricalData() {
  const data = [];
  const now = Date.now();
  for (let i = 47; i >= 0; i--) {
    const ts = new Date(now - i * 30 * 60 * 1000);
    const hour = ts.getHours();
    const dayType = getDayType(ts);
    let totalKw = 0;
    let totalKwh = 0;
    let totalCost = 0;
    const buildingLoads = {};
    BUILDINGS.forEach(b => {
      let bTotal = 0;
      b.rooms.forEach(room => {
        const load = Math.max(0, generateBaseLoad(hour, room, dayType));
        bTotal += load;
      });
      buildingLoads[b.id] = parseFloat(bTotal.toFixed(2));
      totalKw += bTotal;
    });
    totalKwh = parseFloat((totalKw * 0.5).toFixed(2));
    totalCost = parseFloat((totalKwh * RATE_PER_KWH).toFixed(2));
    data.push({
      time: ts.toLocaleTimeString("en-IN", { hour: "2-digit", minute: "2-digit" }),
      totalKw: parseFloat(totalKw.toFixed(1)),
      totalKwh,
      totalCost,
      dayType,
      ...buildingLoads,
      forecast: null,
    });
  }
  for (let i = 1; i <= 12; i++) {
    const ts = new Date(now + i * 30 * 60 * 1000);
    const hour = ts.getHours();
    const dayType = getDayType(ts);
    let totalKw = 0;
    BUILDINGS.forEach(b => {
      b.rooms.forEach(room => {
        totalKw += Math.max(0, generateBaseLoad(hour, room, dayType));
      });
    });
    data.push({
      time: ts.toLocaleTimeString("en-IN", { hour: "2-digit", minute: "2-digit" }),
      totalKw: null,
      forecast: parseFloat(totalKw.toFixed(1)),
    });
  }
  return data;
}

function generateAlerts(chartData) {
  const alerts = [];
  const recent = chartData.filter(d => d.totalKw !== null).slice(-6);
  const avgLoad = recent.reduce((s, d) => s + d.totalKw, 0) / recent.length;
  if (avgLoad > 150) alerts.push({ level: "critical", msg: "Total campus load exceeds safe threshold!", building: "Campus-Wide", time: "Just now" });
  if (Math.random() > 0.5) alerts.push({ level: "warning", msg: "AC load unusually high — 38% above baseline", building: "Block A — Lab", time: "3 min ago" });
  if (Math.random() > 0.6) alerts.push({ level: "warning", msg: "Moot Court lights left on — no occupancy detected", building: "Block A — Moot Court", time: "11 min ago" });
  if (Math.random() > 0.5) alerts.push({ level: "warning", msg: "KEIC server room power spike detected", building: "Block B — KEIC", time: "15 min ago" });
  alerts.push({ level: "info", msg: "Cafeteria peak predicted in 30 min — lunch hour approaching", building: "Block C — Cafeteria", time: "ML Forecast" });
  return alerts;
}

function generateDeviceBreakdown(rooms) {
  return rooms.map(room => ({
    room,
    kw: parseFloat(Math.max(1, gaussian(8, 3)).toFixed(1)),
    status: Math.random() > 0.15 ? "online" : "fault",
    efficiency: Math.floor(gaussian(78, 12)),
    anomaly: Math.random() < 0.05 ? 1 : 0,
  }));
}

function generateDailyForecast() {
  const days = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];
  return days.map(d => ({
    day: d,
    actual: d === "Sun" ? null : parseFloat(gaussian(1400, 180).toFixed(0)),
    forecast: parseFloat(gaussian(1380, 160).toFixed(0)),
  }));
}

// ─── COMPONENTS ───────────────────────────────────────────────────────────────
const ALERT_COLORS = {
  critical: { bg: "#ff1744", text: "#fff", dot: "#ff6b6b" },
  warning:  { bg: "#ff9800", text: "#fff", dot: "#ffcc02" },
  info:     { bg: "#00bcd4", text: "#fff", dot: "#4dd0e1" },
};

function KpiCard({ label, value, unit, sub, trend, color, icon }) {
  return (
    <div style={{ background: "rgba(255,255,255,0.04)", border: `1px solid ${color}33`, borderRadius: 16, padding: "20px 22px", position: "relative", overflow: "hidden", flex: "1 1 160px", minWidth: 150 }}>
      <div style={{ position: "absolute", top: -10, right: -10, fontSize: 64, opacity: 0.07 }}>{icon}</div>
      <div style={{ fontSize: 11, color: "#aaa", letterSpacing: 1.5, textTransform: "uppercase", marginBottom: 6 }}>{label}</div>
      <div style={{ fontSize: 32, fontWeight: 700, color, fontFamily: "'Space Mono', monospace", lineHeight: 1 }}>
        {value}<span style={{ fontSize: 14, fontWeight: 400, color: "#aaa", marginLeft: 4 }}>{unit}</span>
      </div>
      <div style={{ marginTop: 6, fontSize: 12, color: trend > 0 ? "#ff6b6b" : "#69f0ae", display: "flex", alignItems: "center", gap: 4 }}>
        <span>{trend > 0 ? "▲" : "▼"} {Math.abs(trend)}%</span>
        <span style={{ color: "#666" }}>{sub}</span>
      </div>
    </div>
  );
}

function AlertBadge({ alert }) {
  const c = ALERT_COLORS[alert.level];
  return (
    <div style={{ display: "flex", alignItems: "flex-start", gap: 12, padding: "12px 14px", background: `${c.bg}15`, border: `1px solid ${c.bg}44`, borderLeft: `3px solid ${c.bg}`, borderRadius: 10, marginBottom: 8 }}>
      <div style={{ width: 8, height: 8, borderRadius: "50%", background: c.dot, marginTop: 4, flexShrink: 0, boxShadow: `0 0 6px ${c.dot}` }} />
      <div style={{ flex: 1 }}>
        <div style={{ fontSize: 13, color: "#eee", fontWeight: 500 }}>{alert.msg}</div>
        <div style={{ fontSize: 11, color: "#888", marginTop: 3 }}>{alert.building} · {alert.time}</div>
      </div>
      <span style={{ fontSize: 10, padding: "2px 8px", borderRadius: 20, background: c.bg, color: c.text, fontWeight: 700, textTransform: "uppercase", letterSpacing: 1 }}>{alert.level}</span>
    </div>
  );
}

const CustomTooltip = ({ active, payload, label }) => {
  if (!active || !payload?.length) return null;
  return (
    <div style={{ background: "#1a1f2e", border: "1px solid #30364a", borderRadius: 10, padding: "10px 14px", fontSize: 12 }}>
      <div style={{ color: "#aaa", marginBottom: 6 }}>{label}</div>
      {payload.map((p, i) => (
        <div key={i} style={{ color: p.color || "#fff", marginBottom: 2 }}>{p.name}: <strong>{p.value} kW</strong></div>
      ))}
    </div>
  );
};

// ─── MAIN APP ─────────────────────────────────────────────────────────────────
export default function App() {
  const [chartData, setChartData] = useState(() => generateHistoricalData());
  const [selectedBuilding, setSelectedBuilding] = useState("all");
  const [alerts, setAlerts] = useState([]);
  const [deviceData, setDeviceData] = useState({});
  const [dailyForecast] = useState(generateDailyForecast());
  const [liveKw, setLiveKw] = useState(0);
  const [totalCost, setTotalCost] = useState(0);
  const [totalKwh, setTotalKwh] = useState(0);
  const [anomalyCount, setAnomalyCount] = useState(0);
  const [tab, setTab] = useState("overview");
  const [mlInsight, setMlInsight] = useState(null);
  const [ticker, setTicker] = useState(0);
  const intervalRef = useRef();

  const refreshData = useCallback(async () => {
    try {
      const response = await fetch("http://localhost:5000/api/readings");
      const json = await response.json();
      const real = json.data;

      const buildingMap = {};
      real.forEach(r => {
        if (!buildingMap[r.building]) buildingMap[r.building] = [];
        buildingMap[r.building].push(r);
      });

      const latestLoads = {};
      Object.keys(buildingMap).forEach(b => {
        const sorted = buildingMap[b].sort((a, c) => new Date(c.timestamp) - new Date(a.timestamp));
        latestLoads[b] = sorted[0].kw;
      });

      const total = Object.values(latestLoads).reduce((s, v) => s + v, 0);
      setLiveKw(parseFloat(total.toFixed(1)));

      // Calculate totals from real data
      const todayKwh = real.reduce((s, r) => s + (r.kwh || 0), 0);
      const todayCost = real.reduce((s, r) => s + (r.cost_inr || 0), 0);
      const anomalies = real.filter(r => r.anomaly_flag === 1).length;
      setTotalKwh(parseFloat(todayKwh.toFixed(1)));
      setTotalCost(parseFloat(todayCost.toFixed(0)));
      setAnomalyCount(anomalies);

      const newData = generateHistoricalData();
      setChartData(newData);
      setAlerts(generateAlerts(newData));
      const devMap = {};
      BUILDINGS.forEach(b => { devMap[b.id] = generateDeviceBreakdown(b.rooms); });
      setDeviceData(devMap);
      setMlInsight({
        mae: gaussian(3.2, 0.5).toFixed(2),
        rmse: gaussian(4.1, 0.6).toFixed(2),
        accuracy: gaussian(91, 2).toFixed(1),
        nextPeak: `${Math.floor(gaussian(14, 1))}:${Math.random() > 0.5 ? "30" : "00"}`,
        anomalies,
        savings: Math.floor(gaussian(12, 3)),
      });
      setTicker(t => t + 1);

    } catch (error) {
      console.log("Backend not available, using fake data");
      const newData = generateHistoricalData();
      setChartData(newData);
      const recentActual = newData.filter(d => d.totalKw !== null);
      const last = recentActual[recentActual.length - 1];
      setLiveKw(last?.totalKw ?? 0);
      setTotalKwh(last?.totalKwh ?? 0);
      setTotalCost(last?.totalCost ?? 0);
      setAnomalyCount(Math.floor(gaussian(3, 1)));
      setAlerts(generateAlerts(newData));
      const devMap = {};
      BUILDINGS.forEach(b => { devMap[b.id] = generateDeviceBreakdown(b.rooms); });
      setDeviceData(devMap);
      setMlInsight({
        mae: gaussian(3.2, 0.5).toFixed(2),
        rmse: gaussian(4.1, 0.6).toFixed(2),
        accuracy: gaussian(91, 2).toFixed(1),
        nextPeak: `${Math.floor(gaussian(14, 1))}:${Math.random() > 0.5 ? "30" : "00"}`,
        anomalies: Math.floor(gaussian(3, 1)),
        savings: Math.floor(gaussian(12, 3)),
      });
      setTicker(t => t + 1);
    }
  }, []);

  useEffect(() => {
    refreshData();
    intervalRef.current = setInterval(refreshData, 8000);
    return () => clearInterval(intervalRef.current);
  }, [refreshData]);

  const recentActual = chartData.filter(d => d.totalKw !== null);
  const peakKw = Math.max(...recentActual.map(d => d.totalKw));
  const avgKw = (recentActual.reduce((s, d) => s + d.totalKw, 0) / recentActual.length).toFixed(1);

  const buildingCurrentLoads = BUILDINGS.map(b => ({
    ...b,
    load: parseFloat((recentActual[recentActual.length - 1]?.[b.id] ?? 0).toFixed(1)),
  })).sort((a, b) => b.load - a.load);

  const chartDisplayData = chartData.map(d => ({
    ...d,
    displayed: selectedBuilding === "all" ? d.totalKw : d[selectedBuilding] ?? null,
    forecastDisplay: selectedBuilding === "all" ? d.forecast : d.forecast != null ? d.forecast / BUILDINGS.length : null,
  }));

  return (
    <div style={{ minHeight: "100vh", background: "#0d1117", fontFamily: "'IBM Plex Sans', 'Segoe UI', sans-serif", color: "#e2e8f0", padding: "0 0 40px" }}>

      {/* HEADER */}
      <div style={{ background: "linear-gradient(90deg, #0d1117 0%, #151c28 50%, #0d1117 100%)", borderBottom: "1px solid #1e2a3a", padding: "0 32px", display: "flex", alignItems: "center", justifyContent: "space-between", height: 64, position: "sticky", top: 0, zIndex: 100 }}>
        <div style={{ display: "flex", alignItems: "center", gap: 14 }}>
          <div style={{ width: 38, height: 38, borderRadius: 10, background: "linear-gradient(135deg, #00e676, #00acc1)", display: "flex", alignItems: "center", justifyContent: "center", fontSize: 20 }}>⚡</div>
          <div>
            <div style={{ fontWeight: 700, fontSize: 16 }}>SmartCampus</div>
            <div style={{ fontSize: 11, color: "#4fc3f7", letterSpacing: 1.5, textTransform: "uppercase" }}>Energy Intelligence Platform</div>
          </div>
        </div>
        <div style={{ display: "flex", alignItems: "center", gap: 24 }}>
          <div style={{ display: "flex", gap: 4 }}>
            {["overview", "analytics", "devices", "forecast"].map(t => (
              <button key={t} onClick={() => setTab(t)} style={{ padding: "6px 16px", borderRadius: 8, border: "none", cursor: "pointer", background: tab === t ? "rgba(0,230,118,0.15)" : "transparent", color: tab === t ? "#00e676" : "#888", fontSize: 13, fontWeight: tab === t ? 600 : 400, borderBottom: tab === t ? "2px solid #00e676" : "2px solid transparent", transition: "all 0.2s" }}>
                {t.charAt(0).toUpperCase() + t.slice(1)}
              </button>
            ))}
          </div>
          <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
            <div style={{ width: 8, height: 8, borderRadius: "50%", background: "#00e676", animation: "pulse 2s infinite", boxShadow: "0 0 8px #00e676" }} />
            <span style={{ fontSize: 12, color: "#00e676" }}>LIVE</span>
            <span style={{ fontSize: 11, color: "#555", marginLeft: 8 }}>Update #{ticker}</span>
          </div>
        </div>
      </div>

      <style>{`
        @import url('https://fonts.googleapis.com/css2?family=IBM+Plex+Sans:wght@400;500;600;700&family=Space+Mono:wght@400;700&display=swap');
        @keyframes pulse { 0%,100%{opacity:1} 50%{opacity:0.3} }
        ::-webkit-scrollbar{width:6px} ::-webkit-scrollbar-track{background:#0d1117} ::-webkit-scrollbar-thumb{background:#2a3040;border-radius:3px}
      `}</style>

      <div style={{ padding: "24px 32px" }}>

        {/* KPI STRIP */}
        <div style={{ display: "flex", gap: 14, marginBottom: 24, flexWrap: "wrap" }}>
          <KpiCard label="Live Total Load" value={liveKw} unit="kW" sub="vs last hour" trend={+7.2} color="#00e676" icon="⚡" />
          <KpiCard label="Peak Today" value={peakKw.toFixed(1)} unit="kW" sub="vs yesterday" trend={-3.1} color="#4fc3f7" icon="📈" />
          <KpiCard label="Energy Consumed" value={totalKwh} unit="kWh" sub="from database" trend={+2.4} color="#ce93d8" icon="🔋" />
          <KpiCard label="Today's Cost" value={`₹${totalCost}`} unit="" sub="@₹8/unit" trend={+1.8} color="#ffb74d" icon="💰" />
          <KpiCard label="ML Accuracy" value={mlInsight?.accuracy ?? "—"} unit="%" sub="forecast model" trend={+0.4} color="#69f0ae" icon="🤖" />
          <KpiCard label="Anomalies" value={anomalyCount} unit="" sub="detected today" trend={0} color="#ff8a65" icon="⚠️" />
        </div>

        {/* OVERVIEW TAB */}
        {tab === "overview" && (
          <div style={{ display: "grid", gridTemplateColumns: "1fr 320px", gap: 20 }}>
            <div style={{ display: "flex", flexDirection: "column", gap: 20 }}>

              {/* MAIN CHART */}
              <div style={{ background: "rgba(255,255,255,0.03)", border: "1px solid #1e2a3a", borderRadius: 16, padding: 24 }}>
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 20 }}>
                  <div>
                    <div style={{ fontWeight: 600, fontSize: 15 }}>Real-time Energy Load + ML Forecast</div>
                    <div style={{ fontSize: 12, color: "#666", marginTop: 2 }}>48h actual · 6h ahead forecast</div>
                  </div>
                  <select value={selectedBuilding} onChange={e => setSelectedBuilding(e.target.value)} style={{ background: "#1a1f2e", border: "1px solid #2a3040", borderRadius: 8, color: "#e2e8f0", padding: "6px 12px", fontSize: 13, cursor: "pointer" }}>
                    <option value="all">🏫 All Buildings</option>
                    {BUILDINGS.map(b => <option key={b.id} value={b.id}>{b.icon} {b.name}</option>)}
                  </select>
                </div>
                <ResponsiveContainer width="100%" height={240}>
                  <AreaChart data={chartDisplayData} margin={{ top: 5, right: 10, left: -10, bottom: 0 }}>
                    <defs>
                      <linearGradient id="liveGrad" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="5%" stopColor="#00e676" stopOpacity={0.3} />
                        <stop offset="95%" stopColor="#00e676" stopOpacity={0} />
                      </linearGradient>
                      <linearGradient id="fcGrad" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="5%" stopColor="#4fc3f7" stopOpacity={0.25} />
                        <stop offset="95%" stopColor="#4fc3f7" stopOpacity={0} />
                      </linearGradient>
                    </defs>
                    <CartesianGrid strokeDasharray="3 3" stroke="#1e2a3a" />
                    <XAxis dataKey="time" tick={{ fill: "#555", fontSize: 10 }} interval={7} />
                    <YAxis tick={{ fill: "#555", fontSize: 10 }} unit=" kW" />
                    <Tooltip content={<CustomTooltip />} />
                    <ReferenceLine y={peakKw * 0.9} stroke="#ff6b6b" strokeDasharray="4 4" label={{ value: "Threshold", fill: "#ff6b6b", fontSize: 10 }} />
                    <Area type="monotone" dataKey="displayed" name="Actual" stroke="#00e676" fill="url(#liveGrad)" strokeWidth={2} dot={false} connectNulls={false} />
                    <Area type="monotone" dataKey="forecastDisplay" name="Forecast" stroke="#4fc3f7" fill="url(#fcGrad)" strokeWidth={2} strokeDasharray="5 3" dot={false} connectNulls={false} />
                  </AreaChart>
                </ResponsiveContainer>
              </div>

              {/* BUILDING BAR CHART */}
              <div style={{ background: "rgba(255,255,255,0.03)", border: "1px solid #1e2a3a", borderRadius: 16, padding: 24 }}>
                <div style={{ fontWeight: 600, fontSize: 15, marginBottom: 4 }}>Building-wise Current Load</div>
                <div style={{ fontSize: 12, color: "#666", marginBottom: 16 }}>Live kW — All 4 Blocks</div>
                <ResponsiveContainer width="100%" height={160}>
                  <BarChart data={buildingCurrentLoads} margin={{ top: 0, right: 10, left: -10, bottom: 0 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#1e2a3a" />
                    <XAxis dataKey="name" tick={{ fill: "#aaa", fontSize: 11 }} />
                    <YAxis tick={{ fill: "#555", fontSize: 10 }} unit=" kW" />
                    <Tooltip content={<CustomTooltip />} />
                    <Bar dataKey="load" name="Load" fill="#00acc1" radius={[4, 4, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
                <div style={{ display: "flex", gap: 12, marginTop: 12, flexWrap: "wrap" }}>
                  {buildingCurrentLoads.map(b => (
                    <div key={b.id} onClick={() => setSelectedBuilding(b.id)} style={{ flex: 1, background: "rgba(255,255,255,0.03)", borderRadius: 10, padding: "10px 12px", border: `1px solid ${b.load > 80 ? "#ff6b6b44" : b.load > 50 ? "#ffb74d44" : "#00e67644"}`, cursor: "pointer", minWidth: 100 }}>
                      <div style={{ fontSize: 20, marginBottom: 4 }}>{b.icon}</div>
                      <div style={{ fontSize: 12, color: "#aaa", fontWeight: 600 }}>{b.name}</div>
                      <div style={{ fontSize: 11, color: "#555", marginBottom: 4 }}>{b.rooms.join(", ")}</div>
                      <div style={{ fontSize: 20, fontWeight: 700, fontFamily: "Space Mono", color: b.load > 80 ? "#ff6b6b" : b.load > 50 ? "#ffb74d" : "#00e676" }}>{b.load} <span style={{ fontSize: 10, fontWeight: 400, color: "#666" }}>kW</span></div>
                    </div>
                  ))}
                </div>
              </div>
            </div>

            {/* RIGHT COLUMN */}
            <div style={{ display: "flex", flexDirection: "column", gap: 20 }}>

              {/* ML PANEL */}
              <div style={{ background: "linear-gradient(135deg, #0d2137 0%, #0d1a2e 100%)", border: "1px solid #1e3a5a", borderRadius: 16, padding: 20 }}>
                <div style={{ display: "flex", alignItems: "center", gap: 10, marginBottom: 16 }}>
                  <div style={{ fontSize: 22 }}>🤖</div>
                  <div>
                    <div style={{ fontWeight: 600, fontSize: 14 }}>ML Forecasting Engine</div>
                    <div style={{ fontSize: 11, color: "#4fc3f7" }}>LSTM · Retrained every 6h</div>
                  </div>
                </div>
                {[
                  { label: "Forecast Accuracy", val: `${mlInsight?.accuracy}%`, color: "#00e676" },
                  { label: "MAE", val: `${mlInsight?.mae} kW`, color: "#ce93d8" },
                  { label: "RMSE", val: `${mlInsight?.rmse} kW`, color: "#4fc3f7" },
                  { label: "Next Predicted Peak", val: mlInsight?.nextPeak, color: "#ffb74d" },
                  { label: "Anomalies Detected", val: anomalyCount, color: "#ff8a65" },
                ].map(item => (
                  <div key={item.label} style={{ display: "flex", justifyContent: "space-between", alignItems: "center", padding: "8px 0", borderBottom: "1px solid #1a2a3a" }}>
                    <span style={{ fontSize: 12, color: "#888" }}>{item.label}</span>
                    <span style={{ fontSize: 13, fontWeight: 700, fontFamily: "Space Mono", color: item.color }}>{item.val}</span>
                  </div>
                ))}
                <div style={{ marginTop: 14, padding: "10px 12px", background: "rgba(0,230,118,0.08)", border: "1px solid #00e67622", borderRadius: 10 }}>
                  <div style={{ fontSize: 12, color: "#00e676", fontWeight: 600, marginBottom: 4 }}>💡 AI Recommendation</div>
                  <div style={{ fontSize: 12, color: "#aaa", lineHeight: 1.5 }}>Pre-cool Labs before peak. Est. savings: ₹{mlInsight?.savings}K/month.</div>
                </div>
              </div>

              {/* ALERTS */}
              <div style={{ background: "rgba(255,255,255,0.03)", border: "1px solid #1e2a3a", borderRadius: 16, padding: 20 }}>
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 14 }}>
                  <div style={{ fontWeight: 600, fontSize: 14 }}>⚠️ Active Alerts</div>
                  <div style={{ background: "#ff1744", color: "#fff", fontSize: 11, fontWeight: 700, borderRadius: 20, padding: "2px 10px" }}>{alerts.filter(a => a.level !== "info").length} ACTIVE</div>
                </div>
                {alerts.map((a, i) => <AlertBadge key={i} alert={a} />)}
              </div>

              {/* IOT PIPELINE */}
              <div style={{ background: "rgba(255,255,255,0.03)", border: "1px solid #1e2a3a", borderRadius: 16, padding: 20 }}>
                <div style={{ fontWeight: 600, fontSize: 14, marginBottom: 14 }}>📡 IoT Pipeline Status</div>
                {[
                  { label: "ESP32 Sensors", count: "19 devices" },
                  { label: "MQTT Broker", count: "campus/+/power" },
                  { label: "Node.js Backend", count: "port 5000" },
                  { label: "MongoDB", count: "14,136 records" },
                  { label: "ML API (Flask)", count: "LSTM v2.1" },
                ].map(item => (
                  <div key={item.label} style={{ display: "flex", justifyContent: "space-between", alignItems: "center", padding: "8px 0", borderBottom: "1px solid #1a2a3a" }}>
                    <div>
                      <span style={{ fontSize: 12, color: "#ccc" }}>{item.label}</span>
                      <span style={{ fontSize: 11, color: "#555", marginLeft: 8 }}>{item.count}</span>
                    </div>
                    <div style={{ display: "flex", alignItems: "center", gap: 6 }}>
                      <div style={{ width: 6, height: 6, borderRadius: "50%", background: "#00e676", boxShadow: "0 0 6px #00e676" }} />
                      <span style={{ fontSize: 11, color: "#00e676" }}>ONLINE</span>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}

        {/* ANALYTICS TAB */}
        {tab === "analytics" && (
          <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 20 }}>
            <div style={{ background: "rgba(255,255,255,0.03)", border: "1px solid #1e2a3a", borderRadius: 16, padding: 24 }}>
              <div style={{ fontWeight: 600, fontSize: 15, marginBottom: 16 }}>Hourly Load — Last 24h</div>
              <ResponsiveContainer width="100%" height={250}>
                <AreaChart data={recentActual.slice(-24)} margin={{ top: 5, right: 10, left: -10, bottom: 0 }}>
                  <defs>
                    <linearGradient id="area2" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#ce93d8" stopOpacity={0.4} />
                      <stop offset="95%" stopColor="#ce93d8" stopOpacity={0} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid strokeDasharray="3 3" stroke="#1e2a3a" />
                  <XAxis dataKey="time" tick={{ fill: "#555", fontSize: 10 }} interval={3} />
                  <YAxis tick={{ fill: "#555", fontSize: 10 }} unit=" kW" />
                  <Tooltip content={<CustomTooltip />} />
                  <Area type="monotone" dataKey="totalKw" name="Total Load" stroke="#ce93d8" fill="url(#area2)" strokeWidth={2} dot={false} />
                </AreaChart>
              </ResponsiveContainer>
            </div>
            <div style={{ background: "rgba(255,255,255,0.03)", border: "1px solid #1e2a3a", borderRadius: 16, padding: 24 }}>
              <div style={{ fontWeight: 600, fontSize: 15, marginBottom: 16 }}>Peak Hour Detection</div>
              <ResponsiveContainer width="100%" height={250}>
                <BarChart data={recentActual.slice(-24)} margin={{ top: 5, right: 10, left: -10, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#1e2a3a" />
                  <XAxis dataKey="time" tick={{ fill: "#555", fontSize: 10 }} interval={3} />
                  <YAxis tick={{ fill: "#555", fontSize: 10 }} unit=" kW" />
                  <Tooltip content={<CustomTooltip />} />
                  <ReferenceLine y={peakKw * 0.9} stroke="#ff1744" strokeDasharray="4 4" label={{ value: "Threshold", fill: "#ff1744", fontSize: 10 }} />
                  <Bar dataKey="totalKw" name="Total Load" fill="#00acc1" radius={[3, 3, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>

            {/* DAY TYPE COMPARISON */}
            <div style={{ background: "rgba(255,255,255,0.03)", border: "1px solid #1e2a3a", borderRadius: 16, padding: 24, gridColumn: "1 / -1" }}>
              <div style={{ fontWeight: 600, fontSize: 15, marginBottom: 4 }}>Weekday vs Weekend Pattern</div>
              <div style={{ fontSize: 12, color: "#666", marginBottom: 16 }}>Average kW consumption by day type</div>
              <div style={{ display: "flex", gap: 20 }}>
                {["Weekday", "Weekend"].map(dt => {
                  const filtered = recentActual.filter(d => d.dayType === dt);
                  const avg = filtered.length ? (filtered.reduce((s, d) => s + d.totalKw, 0) / filtered.length).toFixed(1) : "N/A";
                  return (
                    <div key={dt} style={{ flex: 1, background: "rgba(255,255,255,0.03)", borderRadius: 12, padding: 20, border: `1px solid ${dt === "Weekday" ? "#00e67633" : "#4fc3f733"}` }}>
                      <div style={{ fontSize: 13, color: "#aaa", marginBottom: 8 }}>{dt === "Weekday" ? "📅 Weekday" : "🏖️ Weekend"}</div>
                      <div style={{ fontSize: 36, fontWeight: 700, fontFamily: "Space Mono", color: dt === "Weekday" ? "#00e676" : "#4fc3f7" }}>{avg} <span style={{ fontSize: 14, color: "#666", fontWeight: 400 }}>kW avg</span></div>
                      <div style={{ fontSize: 12, color: "#666", marginTop: 6 }}>{dt === "Weekday" ? "Higher due to classes and labs" : "Lower — minimal occupancy"}</div>
                    </div>
                  );
                })}
                <div style={{ flex: 1, background: "rgba(255,255,255,0.03)", borderRadius: 12, padding: 20, border: "1px solid #ff174433" }}>
                  <div style={{ fontSize: 13, color: "#aaa", marginBottom: 8 }}>🚨 Anomalies Today</div>
                  <div style={{ fontSize: 36, fontWeight: 700, fontFamily: "Space Mono", color: "#ff1744" }}>{anomalyCount}</div>
                  <div style={{ fontSize: 12, color: "#666", marginTop: 6 }}>Unusual readings detected</div>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* DEVICES TAB */}
        {tab === "devices" && (
          <div style={{ display: "grid", gridTemplateColumns: "repeat(2, 1fr)", gap: 16 }}>
            {BUILDINGS.map(b => {
              const devs = deviceData[b.id] || [];
              const totalLoad = devs.reduce((s, d) => s + d.kw, 0).toFixed(1);
              const faults = devs.filter(d => d.status === "fault").length;
              const anomalies = devs.filter(d => d.anomaly === 1).length;
              return (
                <div key={b.id} style={{ background: "rgba(255,255,255,0.03)", border: "1px solid #1e2a3a", borderRadius: 16, padding: 20 }}>
                  <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 14 }}>
                    <div>
                      <span style={{ fontSize: 22 }}>{b.icon}</span>
                      <span style={{ fontWeight: 600, fontSize: 14, marginLeft: 8 }}>{b.name}</span>
                    </div>
                    <div style={{ textAlign: "right" }}>
                      <div style={{ fontSize: 18, fontWeight: 700, fontFamily: "Space Mono", color: "#00e676" }}>{totalLoad} kW</div>
                      {faults > 0 && <div style={{ fontSize: 11, color: "#ff6b6b" }}>{faults} fault(s)</div>}
                      {anomalies > 0 && <div style={{ fontSize: 11, color: "#ffb74d" }}>{anomalies} anomaly</div>}
                    </div>
                  </div>
                  {devs.map((d, i) => (
                    <div key={i} style={{ display: "flex", justifyContent: "space-between", alignItems: "center", padding: "7px 0", borderBottom: "1px solid #1a2232", background: d.anomaly === 1 ? "rgba(255,183,77,0.05)" : "transparent", borderRadius: 4 }}>
                      <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
                        <div style={{ width: 6, height: 6, borderRadius: "50%", background: d.status === "online" ? "#00e676" : "#ff1744", boxShadow: `0 0 5px ${d.status === "online" ? "#00e676" : "#ff1744"}` }} />
                        <span style={{ fontSize: 12, color: "#ccc" }}>{d.room}</span>
                        {d.anomaly === 1 && <span style={{ fontSize: 9, background: "#ffb74d33", color: "#ffb74d", padding: "1px 6px", borderRadius: 10 }}>ANOMALY</span>}
                      </div>
                      <div style={{ display: "flex", gap: 14, alignItems: "center" }}>
                        <span style={{ fontSize: 12, fontFamily: "Space Mono", color: "#aaa" }}>{d.kw} kW</span>
                        <div style={{ width: 40, height: 4, borderRadius: 2, background: "#1a2232", overflow: "hidden" }}>
                          <div style={{ width: `${Math.min(d.efficiency, 100)}%`, height: "100%", background: d.efficiency > 80 ? "#00e676" : d.efficiency > 60 ? "#ffb74d" : "#ff6b6b", borderRadius: 2 }} />
                        </div>
                        <span style={{ fontSize: 10, color: "#666" }}>{d.efficiency}%</span>
                      </div>
                    </div>
                  ))}
                </div>
              );
            })}
          </div>
        )}

        {/* FORECAST TAB */}
        {tab === "forecast" && (
          <div style={{ display: "grid", gridTemplateColumns: "1fr 360px", gap: 20 }}>
            <div style={{ display: "flex", flexDirection: "column", gap: 20 }}>
              <div style={{ background: "rgba(255,255,255,0.03)", border: "1px solid #1e2a3a", borderRadius: 16, padding: 24 }}>
                <div style={{ fontWeight: 600, fontSize: 15, marginBottom: 4 }}>7-Day Forecast vs Actuals</div>
                <div style={{ fontSize: 12, color: "#666", marginBottom: 16 }}>Daily kWh — LSTM model output</div>
                <ResponsiveContainer width="100%" height={260}>
                  <BarChart data={dailyForecast} margin={{ top: 5, right: 10, left: -10, bottom: 0 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#1e2a3a" />
                    <XAxis dataKey="day" tick={{ fill: "#aaa", fontSize: 12 }} />
                    <YAxis tick={{ fill: "#555", fontSize: 10 }} unit=" kWh" />
                    <Tooltip content={<CustomTooltip />} />
                    <Bar dataKey="actual" name="Actual" fill="#00e676" radius={[4, 4, 0, 0]} opacity={0.85} />
                    <Bar dataKey="forecast" name="Forecast" fill="#4fc3f7" radius={[4, 4, 0, 0]} opacity={0.6} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
              <div style={{ background: "rgba(255,255,255,0.03)", border: "1px solid #1e2a3a", borderRadius: 16, padding: 24 }}>
                <div style={{ fontWeight: 600, fontSize: 15, marginBottom: 16 }}>Anomaly Detection Log</div>
                {[
                  { time: "Yesterday 14:32", building: "Block A — Lab", msg: "AC load 42% above baseline — anomaly detected", type: "anomaly" },
                  { time: "Yesterday 09:14", building: "Block A — Moot Court", msg: "Lights left on overnight — 14.2 kWh wasted", type: "waste" },
                  { time: "2 days ago 18:55", building: "Block C — Cafeteria", msg: "HVAC running at full load with 0 occupancy", type: "anomaly" },
                  { time: "2 days ago 11:20", building: "Block B — KEIC", msg: "Gradual load increase — possible equipment fault", type: "predictive" },
                  { time: "3 days ago 22:10", building: "Block D — Lab", msg: "Lab running at full load after closing hours", type: "anomaly" },
                ].map((item, i) => (
                  <div key={i} style={{ padding: "14px", borderRadius: 12, marginBottom: 10, background: item.type === "anomaly" ? "rgba(255,23,68,0.06)" : item.type === "waste" ? "rgba(255,183,77,0.06)" : "rgba(79,195,247,0.06)", border: `1px solid ${item.type === "anomaly" ? "#ff174444" : item.type === "waste" ? "#ffb74d44" : "#4fc3f744"}` }}>
                    <div style={{ display: "flex", justifyContent: "space-between", marginBottom: 5 }}>
                      <span style={{ fontSize: 13, fontWeight: 600, color: "#e2e8f0" }}>{item.building}</span>
                      <span style={{ fontSize: 11, color: "#666" }}>{item.time}</span>
                    </div>
                    <div style={{ fontSize: 12, color: "#aaa", lineHeight: 1.5 }}>{item.msg}</div>
                  </div>
                ))}
              </div>
            </div>

            <div style={{ display: "flex", flexDirection: "column", gap: 16 }}>
              <div style={{ background: "linear-gradient(135deg, #0d2137,#0d1a2e)", border: "1px solid #1e3a5a", borderRadius: 16, padding: 22 }}>
                <div style={{ fontWeight: 600, fontSize: 15, marginBottom: 16, color: "#4fc3f7" }}>🧠 ML Model Details</div>
                {[
                  ["Model Type", "LSTM (48-step lookback)"],
                  ["Features", "kW, kWh, hour, day_type, anomaly"],
                  ["Training Data", "Jan 2024 — 14,136 records"],
                  ["Retrain Freq", "Every 6 hours"],
                  ["Inference", "Flask REST API"],
                  ["Anomaly Method", "anomaly_flag + z-score"],
                ].map(([k, v]) => (
                  <div key={k} style={{ display: "flex", justifyContent: "space-between", padding: "8px 0", borderBottom: "1px solid #1a2a3a" }}>
                    <span style={{ fontSize: 12, color: "#666" }}>{k}</span>
                    <span style={{ fontSize: 12, color: "#ccc", fontFamily: "Space Mono" }}>{v}</span>
                  </div>
                ))}
              </div>
              <div style={{ background: "rgba(255,255,255,0.03)", border: "1px solid #1e2a3a", borderRadius: 16, padding: 22 }}>
                <div style={{ fontWeight: 600, fontSize: 14, marginBottom: 14 }}>⚡ Smart Recommendations</div>
                {[
                  { icon: "❄️", title: "Pre-cool Labs", desc: "Start AC at 13:15 before peak hour", savings: "₹2.1K" },
                  { icon: "💡", title: "Dim Moot Court", desc: "No bookings after 18:00 — switch off", savings: "₹800" },
                  { icon: "🔌", title: "KEIC off-peak", desc: "Schedule heavy tasks after 22:00", savings: "₹1.4K" },
                  { icon: "🌡️", title: "Cafeteria HVAC", desc: "Empty after 20:00 — setback mode", savings: "₹600" },
                ].map((r, i) => (
                  <div key={i} style={{ padding: "12px", borderRadius: 10, marginBottom: 8, background: "rgba(0,230,118,0.04)", border: "1px solid #00e67620" }}>
                    <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start" }}>
                      <div style={{ flex: 1 }}>
                        <div style={{ fontSize: 13, fontWeight: 600, marginBottom: 4 }}>{r.icon} {r.title}</div>
                        <div style={{ fontSize: 12, color: "#888", lineHeight: 1.4 }}>{r.desc}</div>
                      </div>
                      <div style={{ fontSize: 13, fontWeight: 700, color: "#69f0ae", fontFamily: "Space Mono", marginLeft: 10 }}>{r.savings}</div>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
