# LSTM-Pulse

**Predict. Analyze. Simulate.**

LSTM-Pulse is an educational BTC/USDT market-monitoring and paper-trading workstation. It is designed to pair a JavaScript LSTM forecasting model with a virtual wallet so model decisions can be evaluated without placing real cryptocurrency orders.

## Current status

The initial interface foundation is in place:

- Responsive dark workstation UI for desktop and smaller screens.
- Public Binance BTC/USDT trade-stream connection (no API key).
- Live price chart and market connection status.
- Virtual wallet initialized with **10,000 USDT and 0 BTC**.
- Manual simulated BUY/SELL orders with a configurable 0.10% fee.
- Local-session trade history.
- Signal monitor reserved for real LSTM inference integration.

**Important:** The model panel is intentionally marked as standby until a real LSTM inference pipeline is connected. The current UI does not fabricate forecasts, confidence scores, or trading performance. Automated execution is disabled until a validated strategy is implemented.

## Run locally

No build step or package installation is required.

1. Clone the repository.
2. Open `index.html` in a modern browser, or serve the directory with a local static server.
3. Allow the browser to connect to the public Binance WebSocket endpoint.

For example, with Python:

```bash
python -m http.server 8000
```

Then open http://localhost:8000.

## Safety and scope

- Paper trading only. The application does not submit exchange orders.
- No Binance API keys or private account credentials are required.
- The wallet is an in-browser simulation and resets on page reload.
- Market data is read from Binance's public BTC/USDT trade stream.
- Public market data availability depends on network access and the provider.

## Planned engineering work

1. Integrate the provided JavaScript LSTM implementation and define its input/output contract.
2. Build candle aggregation and a reproducible preprocessing pipeline.
3. Add model training controls, forecast horizon, and prediction diagnostics.
4. Implement explicit BUY/SELL/HOLD thresholds and risk checks.
5. Connect automated paper execution to model signals only after validation.
6. Add persistent session logs, metrics, and the laboratory evidence/documentation.

## Project structure

```
lstm-pulse/
├── index.html
├── styles.css
├── app.js
└── README.md
```

## Disclaimer

LSTM-Pulse is a student learning project, not investment advice or a production trading system. Forecasts may be inaccurate. All orders in this application are simulated.
