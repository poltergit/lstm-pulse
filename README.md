# LSTM-Pulse
**Predict. Analyze. Simulate.**

> Interface direction: **The Observatory** — a connected market-to-model-to-portfolio research experience with a midnight observatory palette, electric-cyan signal language, and inspectable recurrent diagnostics.

LSTM-Pulse is an educational BTC/USDT forecasting and automated paper-trading workstation built in browser JavaScript. It extends the architecture of the [MSU-IIT BZUI-LSTM-BTCUSDT reference project](https://github.com/msuiit-ph/BZUI-LSTM-BTCUSDT) with an in-code virtual account, forecast-driven BUY/SELL/HOLD decisions, simulated order execution, portfolio accounting, and model visualizations.

> **Safety boundary:** This project uses a local JavaScript dummy wallet only. It does not create or connect to a real exchange account, use API keys, use an external testnet, or submit cryptocurrency transactions. Binance endpoints are used only for public market data.

## Laboratory requirements coverage

| Requirement | Implementation |
|---|---|
| JavaScript dummy account: 10,000 USDT and 0 BTC | In-memory wallet initialized in `app.js` |
| Track USDT, BTC, position, equity and net PnL | Live portfolio readouts; equity marked to latest observed trade tick, with latest closed candle as fallback |
| Reset account | Reset Wallet stops the bot, restores starting balances and clears session history |
| TinyLSTM forecasts from closed candles | Adapted `TinyLSTM` with BPTT, return normalization and sliding training windows |
| BUY / SELL / HOLD thresholds | BUY at or above +0.05%; SELL at or below -0.05%; otherwise HOLD; wallet eligibility is checked separately during execution |
| Simulated execution at latest closed candle | Manual and bot orders use the latest closed candle close, never the live tick price |
| Order sizing and transaction costs | Configurable fixed BTC quantity; 0.10% simulated fee |
| Trade history | Timestamp, side, execution price, quantity, forecast change, fee, AUTO/MANUAL source, and post-order USDT/BTC balances |
| Bot controls | Start, Stop and Reset Wallet |
| Live model visualizations | Gate monitor and interactive unrolled sequence graph |
| Public repository and documentation | Source, setup instructions, parameters and screenshot evidence directory |

## Architecture

- **`index.html`** — dashboard, account metrics, bot controls, forecast monitor, gate diagnostics and unrolled network panel.
- **`styles.css`** — responsive Midnight / Daylight design system and workstation interface.
- **`app.js`** — public market feeds, closed-candle training loop, forecast projection, wallet accounting, threshold-based model signals, execution eligibility and simulated fills with live feedback.
- **`tiny-lstm.js`** — single-cell scalar-input LSTM with forget, input, candidate and output gates and BPTT training.
- **`unroll-graph.js`** — interactive canvas visualization of sequential LSTM states.
- **`screenshots/`** — required local test evidence.

The TinyLSTM implementation is adapted from the reference project. The model is deliberately small and educational; its output is not a validated trading strategy.

## Data and model pipeline

1. Connect to Binance's public BTCUSDT trade WebSocket for the live last-trade display.
2. Fetch historical klines from the public `/api/v3/klines` endpoint. No credentials are sent.
3. Filter out the currently forming candle; model training and bot decisions use closed candles only.
4. Convert close prices to percentage returns and normalize them using the initial training sample's mean and standard deviation.
5. Construct overlapping samples of 20 normalized returns and the following return as target.
6. Train the TinyLSTM for 30 epochs at a learning rate of 0.005 when a new closed candle arrives.
7. Recursively feed model-predicted returns into the network to produce a 20-step forecast.
8. Compare the projected endpoint with the latest closed candle close to calculate forecast percentage movement.
9. Classify the model projection as BUY / SELL / HOLD using the configured percentage thresholds. This model signal is kept separate from wallet eligibility.
10. If the bot is running and a new closed candle has been evaluated, check the virtual wallet and simulate an eligible order at that candle's close. If the signal is blocked by insufficient funds or no BTC position, the execution feedback explains why; HOLD and stopped automation are also reported without creating a trade.

The gate monitor exposes the latest forward-pass forget, input, candidate and output values, together with cell and hidden states. The unrolled graph represents the 20 sequence steps and allows inspection of each cell's values.

## Simulation parameters

| Parameter | Value |
|---|---:|
| Symbol | BTCUSDT |
| Requested default interval | 1s (selectable: 1s, 1m, 5m, 15m, 1h) |
| Effective interval | Selected interval, with automatic 1m fallback if 1s history is unavailable or insufficient |
| Input window | 20 closed candles |
| Forecast horizon | 20 steps |
| Training epochs per new closed candle | 30 |
| Learning rate | 0.005 |
| BUY threshold | +0.05% (editable in dashboard) |
| SELL threshold | -0.05% (editable in dashboard) |
| Starting virtual balance | 10,000.00 USDT |
| Starting BTC | 0 BTC |
| Default order size | 0.01 BTC (editable in the dashboard) |
| Simulated fee | 0.10% per order |

The order quantity can be changed in the paper-trading panel. The BUY signal requires enough virtual USDT to cover the order and fee. A SELL signal requires a positive BTC position; if the remaining position is smaller than the configured order size, the bot sells the remaining quantity.

## Portfolio accounting

- BUY: deduct `price × quantity + fee` from virtual USDT and add quantity to virtual BTC.
- SELL: deduct quantity from virtual BTC and credit `price × quantity - fee` to virtual USDT.
- Equity: `USDT balance + BTC balance × latest observed trade tick`; if no live tick has been received, the latest closed candle close is used as a fallback.
- Net PnL: `current portfolio equity - 10,000 USDT`.

The account and history are held in JavaScript memory for the current page session. Reloading the page starts a fresh wallet. Reset Wallet also stops the bot and clears the trade history.

## Interface and data availability

- Use the theme control in the top bar to switch between Midnight and Daylight; the preference is saved in the current browser.
- The live trade WebSocket and historical candle REST feed are tracked separately. The market headline and portfolio valuation use the latest observed public trade tick; manual and automated simulated orders always execute at the latest completed candle close. A connected live ticker does not imply historical candles are available. Historical candle polling adapts to the selected interval (faster for 1-second data, slower for longer intervals) to avoid repeatedly requesting unchanged candles.
- The default request is 1-second candles. When the public endpoint returns no completed candles or fewer than the minimum training requirement, the app retries using 1-minute candles and displays the actual interval.
- The LSTM gate monitor and unrolled network remain in an explicit waiting state until a real forward pass has completed; placeholder values are not presented as live diagnostics.

## Run locally

Requirements: a modern browser, Python 3 (or another static HTTP server), and internet access for public market data.

```bash
git clone https://github.com/poltergit/lstm-pulse.git
cd lstm-pulse
python -m http.server 8000
```

Open [http://localhost:8000](http://localhost:8000). Do not open `index.html` directly from the filesystem; ES modules require an HTTP origin. No package installation, API key, exchange account or secret is required.

## Test procedure

1. Start the local HTTP server and open the dashboard.
2. Wait for the public trade stream and historical closed candles to load.
3. Confirm the starting wallet reads 10,000.00 USDT and 0.000000 BTC.
4. Choose an active candle interval (1s is the default for faster lab testing).
5. Start the bot. It evaluates each newly closed candle once and only trades when the forecast threshold and wallet checks allow it.
6. Observe account balances, equity, PnL, model gates, forecast overlay and trade history.
7. Stop the bot and use Reset Wallet to repeat the run.
8. Capture the three required screenshots listed below and add the actual image files to `screenshots/`.

## Test evidence — screenshots required

The repository includes a `screenshots/` directory. The three screenshots must be captured from an actual local browser test; placeholder or fabricated images are intentionally not included.

| Required evidence | File name | What must be visible |
|---|---|---|
| Dummy account & portfolio summary | `screenshots/01-portfolio.png` | USDT, BTC, total equity and net PnL, including an updated balance after a simulated order |
| Simulated trade execution log | `screenshots/02-trade-history.png` | At least one automated BUY and/or SELL with timestamp, price, quantity, forecast change and post-trade balances |
| Forecast chart & network visualizations | `screenshots/03-lstm-visualization.png` | BTC/USDT chart with forecast overlay, live gate values and unrolled LSTM graph |

After capturing, ensure the filenames match the table above. The images can then be embedded here and committed with the source. Do not claim a trade occurred unless the local run actually records one.

## Evaluation notes and limitations

- BUY / SELL / HOLD labels are threshold-based classifications of a tiny experimental model's endpoint projection. They are not calibrated confidence estimates or financial recommendations.
- The displayed MAPE compares recorded one-step predictions with later closed candle values and a repeat-last-close baseline. It is a small rolling diagnostic, not proof of generalization.
- Public Binance endpoints may be unavailable or rate-limited depending on network, region and provider availability.
- The virtual wallet and trade log are session-local; persistence is not part of this lab's in-code dummy-account requirement.
- Automated paper trading is controlled explicitly by Start and Stop. Each newly evaluated closed candle reports whether automation is stopped, the model says HOLD, a simulated order filled, or a signal could not execute because the wallet is ineligible. Only successful simulated fills appear in the trade journal. Orders remain simulated only.

## Submission checklist

- [x] Public GitHub repository.
- [x] Source code and README committed.
- [x] In-code dummy wallet and reset control.
- [x] LSTM signal logic and simulated execution.
- [x] Start / Stop controls, editable signal thresholds and trade history.
- [x] Gate and unrolled network visualizations.
- [ ] Run the application in a local browser and capture all three real screenshots.
- [ ] Review the screenshots and test results, then commit the images.
- [ ] Submit the public repository URL on MOLE: Course ID **9867**, Section **2**.

LSTM-Pulse is a student learning project, not a production trading system. All orders are simulated.
