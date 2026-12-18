# LSTM-Pulse

**Predict. Analyze. Simulate.**

LSTM-Pulse is an educational BTC/USDT forecasting and paper-trading workstation. It pairs a small browser-based LSTM with a virtual wallet so the forecasting workflow can be inspected without placing cryptocurrency orders.

## Current implementation

- Responsive dark workstation interface.
- Binance public trade WebSocket for the live last-trade display.
- Binance public klines REST endpoint for historical, closed BTC/USDT candles.
- A 20-candle input window and recursive 20-step forecast.
- Percentage-return preprocessing with mean/std normalization.
- TinyLSTM training using BPTT: 30 epochs per newly observed closed candle, learning rate 0.005.
- Experimental BUY / SELL / HOLD classification using endpoint-move thresholds of +0.05% / -0.05%.
- Basic out-of-sample one-step prediction comparison against a repeat-last-close baseline.
- Virtual wallet initialized with **10,000 USDT and 0 BTC**.
- Manual simulated orders with a 0.10% fee and local-session activity history.

## Model and data workflow

1. Load recent BTCUSDT klines from Binance's public REST API.
2. Exclude the currently forming candle.
3. Convert close prices into percentage returns.
4. Normalize returns using the mean and standard deviation calculated when the model is initialized.
5. Build overlapping training samples containing 20 normalized returns and the following return as target.
6. Train the TinyLSTM for 30 epochs at a learning rate of 0.005 when a new closed candle is observed.
7. Recursively feed each predicted return back into the model to generate 20 future price estimates.

The model implementation is kept in `tiny-lstm.js` and adapted from the educational reference project [msuiit-ph/BZUI-LSTM-BTCUSDT](https://github.com/msuiit-ph/BZUI-LSTM-BTCUSDT). The reference model has only 14 parameters and is not expected to forecast markets reliably.

## Run locally

No build step or package installation is required.

```bash
git clone https://github.com/poltergit/lstm-pulse.git
cd lstm-pulse
python -m http.server 8000
```

Open http://localhost:8000 in a modern browser. The page uses JavaScript modules, so serve it over HTTP rather than opening the HTML file directly. Internet access is required for Binance public market data and Google Fonts.

## Safety and interpretation

- Paper trading only. The app does not submit exchange orders.
- No Binance API keys or private account credentials are used.
- The virtual wallet and trade history exist only in the current browser session and reset on reload.
- The LSTM output is experimental. BUY / SELL / HOLD labels are threshold classifications of the model's projected endpoint, not validated trading recommendations.
- Confidence is deliberately marked **Not calibrated**; the application does not invent a confidence score.
- The prediction check compares available one-step predictions with later candle closes and a repeat-last-close baseline. It is not a guarantee of future accuracy.
- Automated execution remains disabled pending further validation and risk-control testing.

## Project structure

```
lstm-pulse/
├── index.html
├── styles.css
├── app.js
├── tiny-lstm.js
└── README.md
```

## Known limitations / next work

- Model diagnostics and forecast visualization can be expanded, including gate-state inspection and an unrolled network view.
- Candle timeframe, input window, training epochs, and forecast horizon are currently fixed in configuration.
- Historical prediction scoring is session-local and limited by the candles retained in the current fetch.
- Wallet persistence, configurable order sizing, robust trade validation, automated paper execution, and full browser QA remain future work.
- Public Binance endpoints may be unavailable due to network, regional, or provider restrictions.

LSTM-Pulse is a student learning project, not investment advice or a production trading system. All orders are simulated.
