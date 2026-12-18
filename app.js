import { TinyLSTM } from "./tiny-lstm.js";

const $ = (id) => document.getElementById(id);
const CONFIG = { symbol: "BTCUSDT", interval: "1s", candleCount: 300, window: 20, horizon: 20, epochs: 30, learningRate: 0.005, buyThreshold: 0.0005, sellThreshold: -0.0005, feeRate: 0.001 };
const state = {
  price: 0, previous: 0, prices: [], trades: [], usdt: 10000, btc: 0,
  startEquity: 10000, connected: false, socket: null, orderSize: 0.01,
  candles: [], model: null, norm: null, trainedAt: null, forecast: [],
  predictions: new Map(), training: false, lastModelError: null
};
const money = n => new Intl.NumberFormat("en-US", { style: "currency", currency: "USD" }).format(n);
const number = (n, d = 2) => Number(n).toLocaleString("en-US", { minimumFractionDigits: d, maximumFractionDigits: d });
const fmtTime = ms => new Date(ms).toLocaleTimeString();

function updateClock() { $("clock").textContent = new Date().toISOString().slice(11, 19) + " UTC"; }
setInterval(updateClock, 1000); updateClock();

function updateWallet() {
  const equity = state.usdt + state.btc * state.price;
  const pnl = equity - state.startEquity;
  $("equity").textContent = money(equity);
  $("usdt").textContent = money(state.usdt);
  $("btc").textContent = number(state.btc, 6);
  $("pnl").textContent = (pnl < 0 ? "−" : "+") + money(Math.abs(pnl));
  $("pnl").className = "metric-value " + (pnl > 0 ? "positive" : pnl < 0 ? "negative" : "");
  $("equity-change").textContent = (pnl >= 0 ? "+" : "") + number(pnl / state.startEquity * 100, 2) + "%";
  $("equity-change").className = "neutral-tag " + (pnl > 0 ? "positive" : pnl < 0 ? "negative" : "");
  $("notional").textContent = state.price ? money(state.price * state.orderSize) : "—";
  $("buy-btn").disabled = !state.connected || state.price <= 0;
  $("sell-btn").disabled = !state.connected || state.price <= 0 || state.btc < state.orderSize;
}

function setConnection(ok) {
  state.connected = ok;
  $("connection-label").textContent = ok ? "Market feed connected" : "Market feed disconnected";
  $("feed-state").textContent = ok ? "CONNECTED" : "RECONNECTING";
  $("chart-empty").style.display = state.prices.length ? "none" : "grid";
  updateWallet();
}

function drawChart() {
  const canvas = $("price-chart"), rect = canvas.getBoundingClientRect(), dpr = window.devicePixelRatio || 1;
  if (!rect.width || !rect.height) return;
  canvas.width = Math.round(rect.width * dpr); canvas.height = Math.round(rect.height * dpr);
  const ctx = canvas.getContext("2d"); ctx.scale(dpr, dpr);
  const w = rect.width, h = rect.height, data = state.prices.slice(-90);
  ctx.clearRect(0, 0, w, h);
  for (let i = 0; i < 4; i++) {
    const y = 8 + i * (h - 20) / 3;
    ctx.beginPath(); ctx.strokeStyle = "#252c34"; ctx.lineWidth = 1; ctx.setLineDash([3, 5]);
    ctx.moveTo(0, y); ctx.lineTo(w, y); ctx.stroke();
  }
  if (data.length < 2) return;
  let min = Math.min(...data), max = Math.max(...data), pad = (max - min) * 0.18 || 1;
  min -= pad; max += pad;
  const pts = data.map((v, i) => ({ x: i / (data.length - 1) * w, y: h - 10 - (v - min) / (max - min) * (h - 20) }));
  const grad = ctx.createLinearGradient(0, 0, 0, h);
  grad.addColorStop(0, "rgba(182,243,106,.16)"); grad.addColorStop(1, "rgba(182,243,106,0)");
  ctx.beginPath(); pts.forEach((p, i) => i ? ctx.lineTo(p.x, p.y) : ctx.moveTo(p.x, p.y));
  ctx.lineTo(w, h); ctx.lineTo(0, h); ctx.closePath(); ctx.fillStyle = grad; ctx.fill();
  ctx.beginPath(); pts.forEach((p, i) => i ? ctx.lineTo(p.x, p.y) : ctx.moveTo(p.x, p.y));
  ctx.strokeStyle = "#b6f36a"; ctx.lineWidth = 1.7; ctx.stroke();
  const last = pts[pts.length - 1]; ctx.beginPath(); ctx.arc(last.x, last.y, 3, 0, Math.PI * 2);
  ctx.fillStyle = "#b6f36a"; ctx.fill();
  $("axis-top").textContent = number(max, 0); $("axis-mid").textContent = number((max + min) / 2, 0); $("axis-bottom").textContent = number(min, 0);
}

function onTrade(price) {
  if (!Number.isFinite(price) || price <= 0) return;
  state.previous = state.price; state.price = price; state.prices.push(price);
  if (state.prices.length > 180) state.prices.shift();
  $("market-price").textContent = money(price);
  const delta = state.previous ? (price - state.previous) / state.previous * 100 : 0;
  $("market-change").textContent = state.previous ? (delta >= 0 ? "+" : "") + number(delta, 3) + "% from previous tick" : "Live price";
  $("market-change").className = "price-change " + (delta > 0 ? "positive" : delta < 0 ? "negative" : "");
  $("last-update").textContent = new Date().toLocaleTimeString();
  $("chart-empty").style.display = "none"; drawChart(); updateWallet();
}

function connectMarket() {
  try {
    const socket = new WebSocket("wss://stream.binance.com:9443/ws/btcusdt@trade");
    state.socket = socket;
    socket.onopen = () => setConnection(true);
    socket.onmessage = event => {
      try { const data = JSON.parse(event.data); if (data.p) onTrade(Number(data.p)); } catch (_) {}
    };
    socket.onerror = () => setConnection(false);
    socket.onclose = () => { setConnection(false); setTimeout(connectMarket, 3500); };
  } catch (_) { setConnection(false); setTimeout(connectMarket, 5000); }
}

async function fetchClosedCandles() {
  const url = `https://api.binance.com/api/v3/klines?symbol=${CONFIG.symbol}&interval=${CONFIG.interval}&limit=${CONFIG.candleCount}`;
  const response = await fetch(url, { cache: "no-store" });
  if (!response.ok) throw new Error(`Binance candle endpoint returned HTTP ${response.status}`);
  const rows = await response.json();
  const now = Date.now();
  return rows.filter(row => Number(row[6]) < now).map(row => ({
    time: Number(row[0]), open: Number(row[1]), high: Number(row[2]),
    low: Number(row[3]), close: Number(row[4])
  })).filter(c => Number.isFinite(c.close) && c.close > 0);
}

function resetModel() {
  state.model = new TinyLSTM();
  state.norm = null;
  state.trainedAt = null;
  state.forecast = [];
  state.predictions.clear();
}

function trainAndForecast(candles) {
  if (candles.length < CONFIG.window + 3) throw new Error("Waiting for enough closed candles to build training windows.");
  const latest = candles[candles.length - 1];
  if (latest.time === state.trainedAt && state.forecast.length === CONFIG.horizon) return;
  const closes = candles.map(c => c.close);
  const returns = closes.slice(1).map((value, i) => value / closes[i] - 1);
  if (!state.norm) {
    const mean = returns.reduce((sum, value) => sum + value, 0) / returns.length;
    const variance = returns.reduce((sum, value) => sum + (value - mean) ** 2, 0) / returns.length;
    state.norm = { mean, std: Math.sqrt(variance) || 1e-9 };
  }
  const { mean, std } = state.norm;
  const normalized = returns.map(value => (value - mean) / std);
  const samples = [];
  for (let i = 0; i + CONFIG.window < normalized.length; i++) {
    samples.push({ x: normalized.slice(i, i + CONFIG.window), y: normalized[i + CONFIG.window] });
  }
  if (!samples.length) throw new Error("Not enough samples to train the model.");
  for (let epoch = 0; epoch < CONFIG.epochs; epoch++) {
    for (const sample of samples) state.model.trainStep(sample.x, sample.y, CONFIG.learningRate);
  }

  const sequence = normalized.slice(-CONFIG.window);
  const first = state.model.forward(sequence);
  let predictedPrice = closes[closes.length - 1];
  const future = [];
  const step = normalizedReturn => {
    predictedPrice *= 1 + (normalizedReturn * std + mean);
    future.push(predictedPrice);
  };
  step(first.yPred);
  sequence.push(first.yPred); sequence.shift();
  for (let i = 1; i < CONFIG.horizon; i++) {
    const next = state.model.forward(sequence).yPred;
    step(next); sequence.push(next); sequence.shift();
  }

  state.trainedAt = latest.time;
  state.forecast = future;
  state.predictions.set(latest.time + 1000, future[0]);
  while (state.predictions.size > 1200) state.predictions.delete(state.predictions.keys().next().value);
  renderModel({ samples: samples.length, close: latest.close, forecast: future, trainedAt: latest.time });
}

function renderModel({ samples, close, forecast, trainedAt }) {
  const finalPrice = forecast[forecast.length - 1];
  const move = (finalPrice / close - 1) * 100;
  const signal = move >= CONFIG.buyThreshold * 100 ? "BUY" : move <= CONFIG.sellThreshold * 100 ? "SELL" : "HOLD";
  $("model-status-label").textContent = "MODEL ACTIVE";
  $("model-status").classList.add("active");
  $("signal-word").textContent = signal;
  $("signal-arrow").textContent = signal === "BUY" ? "↗" : signal === "SELL" ? "↘" : "—";
  $("signal-word").className = "signal-word " + signal.toLowerCase();
  $("signal-caption").textContent = `20-step model projection · ${number(move, 3)}%`;
  $("forecast").textContent = (move >= 0 ? "+" : "") + number(move, 3) + "%";
  $("confidence").textContent = "Not calibrated";
  $("model-detail").textContent = `${samples} training windows · ${CONFIG.epochs} epochs · updated ${fmtTime(trainedAt)} UTC`;
  $("forecast-detail").textContent = `Projected endpoint ${money(finalPrice)} · last closed candle ${money(close)}`;
  $("signal-note-text").textContent = "Experimental model output only. The tiny LSTM is not validated for profitable trading; confidence is not calculated.";
  $("bot-description").textContent = "Automated execution remains disabled pending validation";
}

function updatePredictionCheck(candles) {
  const scored = [];
  for (let i = 1; i < candles.length; i++) {
    const prediction = state.predictions.get(candles[i].time);
    if (prediction != null) scored.push({ prediction, actual: candles[i].close, baseline: candles[i - 1].close });
  }
  if (!scored.length) {
    $("prediction-check").textContent = "Prediction check: waiting for the next candle to close.";
    return;
  }
  const mape = key => scored.reduce((sum, row) => sum + Math.abs(row[key] - row.actual) / row.actual, 0) / scored.length * 100;
  $("prediction-check").textContent = `Out-of-sample checks: ${scored.length} · LSTM MAPE ${number(mape("prediction"), 4)}% · repeat-last-close baseline ${number(mape("baseline"), 4)}%.`;
}

async function refreshModel() {
  if (state.training) return;
  state.training = true;
  try {
    const candles = await fetchClosedCandles();
    state.candles = candles;
    trainAndForecast(candles);
    updatePredictionCheck(candles);
    state.lastModelError = null;
  } catch (error) {
    state.lastModelError = error;
    $("model-status-label").textContent = "MODEL WAITING";
    $("model-status").classList.remove("active");
    $("signal-caption").textContent = error.message;
    $("model-detail").textContent = "Forecast unavailable until market candles load successfully.";
  } finally {
    state.training = false;
  }
}

function renderTrades() {
  const body = $("trade-rows");
  if (!state.trades.length) {
    body.innerHTML = '<tr class="empty-row"><td colspan="4"><span class="empty-icon">⌁</span>No trades yet. Your simulated orders will appear here.</td></tr>';
  } else {
    body.innerHTML = state.trades.slice(0, 8).map(t =>
      `<tr><td class="${t.side === "BUY" ? "type-buy" : "type-sell"}">${t.side}</td><td>${money(t.price)}</td><td>${number(t.qty, 6)} BTC</td><td>${t.time}</td></tr>`
    ).join("");
  }
  $("trade-count").textContent = state.trades.length + " RECORDS";
}

function execute(side) {
  const qty = state.orderSize, notional = qty * state.price, fee = notional * CONFIG.feeRate;
  if (!state.connected || !state.price) return;
  if (side === "BUY") {
    if (state.usdt < notional + fee) { alert("Not enough USDT in the virtual wallet for this order."); return; }
    state.usdt -= notional + fee; state.btc += qty;
  } else {
    if (state.btc < qty) { alert("Not enough BTC in the virtual wallet for this order."); return; }
    state.btc -= qty; state.usdt += notional - fee;
  }
  state.trades.unshift({ side, price: state.price, qty, time: new Date().toLocaleTimeString() });
  renderTrades(); updateWallet();
}

$("buy-btn").addEventListener("click", () => execute("BUY"));
$("sell-btn").addEventListener("click", () => execute("SELL"));
$("clear-history").addEventListener("click", () => { state.trades = []; renderTrades(); });
$("bot-toggle").disabled = true;
window.addEventListener("resize", drawChart);

connectMarket();
refreshModel();
setInterval(refreshModel, 5000);
updateWallet();
renderTrades();
