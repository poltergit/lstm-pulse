# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Users

Primary users are students using the application as an educational BTC/USDT forecasting and paper-trading laboratory. Secondary users are instructors and evaluators who inspect the forecasting workflow, model behavior, simulated decisions, portfolio accounting, and required demonstration evidence.

## Product Purpose

LSTM-Pulse demonstrates how a small Long Short-Term Memory (LSTM) model can process BTC/USDT market data, produce a multi-step forecast, translate the projected movement into BUY / SELL / HOLD signals, and evaluate those signals through a simulated portfolio. Success means users can follow the complete relationship between market observations, model output, strategy decisions, and virtual account outcomes in one understandable browser experience.

## Positioning

LSTM-Pulse combines an inspectable, browser-based TinyLSTM forecasting pipeline with a locally simulated trading account. Users can examine recurrent-cell gate values and an unrolled sequence visualization while seeing how forecasts influence a paper-trading strategy. It is an educational simulation, not a validated investment system or exchange-trading product.

## Operating Context

The application is used in an academic laboratory setting and evaluated through a browser demonstration. It loads public BTC/USDT market data over the internet, trains and runs its model in browser JavaScript, and maintains the virtual wallet and trade history in the current page session. Users may run it locally through a static HTTP server. The required demonstration evidence covers the initial and updated portfolio, simulated trade execution history, and forecast/model visualizations.

## Capabilities and Constraints

- Market: BTC/USDT public market data from Binance endpoints. The live trade stream and historical candle feed are distinct data sources and must report their status separately.
- Forecasting: a small JavaScript TinyLSTM model trains on closed-candle returns, produces a 20-step projection, and exposes gate and recurrent-state diagnostics.
- Strategy: forecast movement is evaluated as BUY / SELL / HOLD against configurable thresholds.
- Simulation: the starting virtual wallet is 10,000 USDT and 0 BTC. Orders are simulated locally in JavaScript with configurable quantity and a simulated fee. Portfolio equity is marked to the latest closed candle.
- Controls: users can start and stop automated paper trading, place manual simulated orders, change supported candle intervals and parameters, and reset the virtual wallet.
- History: wallet and trade history are held in page memory; reloading the page starts a fresh session.
- Safety boundary: no real exchange account, API keys, external testnet, or real cryptocurrency transactions. Public exchange endpoints are used only for market data.
- Model limitation: the forecast and signals are experimental educational outputs. Forecast confidence is not calibrated, and the model is not a validated trading recommendation.
- Preserve the assignment's required evidence: portfolio summary, simulated execution log, and forecast chart with model visualizations.
- The first screen is intended to present market state, model forecast, and virtual portfolio as one connected experience rather than a collection of disconnected feature sections.
- Open decision: the exact visual direction and detailed screen composition will be selected in the Impeccable direction round before visual implementation.

## Brand Commitments

Keep the product name LSTM-Pulse and its focus on BTC/USDT forecasting, inspectable model behavior, and safe paper trading. The interface should feel professional, approachable to students, and creatively authored rather than generic or formulaic. Do not imply real trading, predictive certainty, calibrated confidence, or investment validity.

## Evidence on Hand

- Source implementation: `index.html`, `styles.css`, `app.js`, `tiny-lstm.js`, and `unroll-graph.js`.
- Project documentation: `README.md`.
- Automated test suite: `tests/tiny-lstm.test.mjs`.
- Required browser screenshots are specified in `screenshots/README.md`; actual captured evidence is not yet present and must not be fabricated.

## Product Principles

1. Make the complete market-to-model-to-simulation relationship understandable.
2. Keep model behavior inspectable rather than presenting predictions as unexplained authority.
3. Make the educational workflow approachable to students and straightforward for instructors to evaluate.
4. Keep every trade virtual and the safety boundary explicit.
5. Preserve factual accuracy: distinguish live ticks from closed candles, experimental forecasts from validated performance, and actual evidence from illustrative states.
