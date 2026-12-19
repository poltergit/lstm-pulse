# LSTM-Pulse

### Predict. Analyze. Simulate.

**LSTM-Pulse** is an educational BTC/USDT forecasting and automated paper-trading workstation built with browser-based JavaScript. It extends the [MSU-IIT BZUI-LSTM-BTCUSDT reference project](https://github.com/msuiit-ph/BZUI-LSTM-BTCUSDT) with a virtual wallet, forecast-driven BUY/SELL/HOLD signals, simulated order execution, portfolio accounting, and inspectable LSTM visualizations.

The interface follows **The Observatory** direction: a connected market-to-model-to-portfolio experience that makes the forecasting process and its simulated outcomes visible in one workstation.

> [!IMPORTANT]
> **Simulation only.** All orders are simulated locally in JavaScript. The application does not connect to a real exchange account, use API keys, access an external exchange testnet, or submit real cryptocurrency transactions. Binance is used only as a source of public market data.

---

## Table of contents

- [Project overview](#project-overview)
- [Laboratory requirements coverage](#laboratory-requirements-coverage)
- [Features](#features)
- [System architecture](#system-architecture)
- [Market data and forecasting workflow](#market-data-and-forecasting-workflow)
- [Trading strategy and simulation rules](#trading-strategy-and-simulation-rules)
- [Portfolio accounting](#portfolio-accounting)
- [Configuration and default parameters](#configuration-and-default-parameters)
- [Getting started](#getting-started)
- [How to use the application](#how-to-use-the-application)
- [Testing and verification](#testing-and-verification)
- [Submission screenshots](#submission-screenshots)
- [Limitations and safety](#limitations-and-safety)
- [Repository structure](#repository-structure)
- [Submission information](#submission-information)

## Project overview

The project demonstrates the relationship between four stages of an educational forecasting and paper-trading workflow:

1. **Market observation** — retrieve public BTC/USDT market data.
2. **Model forecasting** — train a compact LSTM model using completed candle data and generate a multi-step projection.
3. **Signal evaluation** — classify the projected movement as BUY, SELL, or HOLD using configurable thresholds.
4. **Paper trading** — optionally simulate eligible orders against a JavaScript dummy wallet and record the resulting account changes.

The model, strategy, and virtual account run in the browser. The wallet and trade history exist only for the current page session; reloading the page creates a fresh session.

## Laboratory requirements coverage

| Laboratory requirement                                | LSTM-Pulse implementation                                                                                            |
| ----------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------- |
| Initialize a dummy account with 10,000 USDT and 0 BTC | In-memory JavaScript wallet starts with exactly 10,000 USDT and 0 BTC.                                               |
| Track portfolio balances and performance              | Dashboard displays available USDT, BTC position, portfolio equity, and net profit/loss.                              |
| Reset the dummy account                               | Reset Wallet stops automation, restores the starting balances, and clears session trade history.                     |
| Retain an LSTM forecasting pipeline                   | TinyLSTM trains on historical closed-candle returns and produces a 20-step projection.                               |
| Generate BUY / SELL / HOLD decisions                  | Forecast movement is compared with configurable BUY and SELL percentage thresholds.                                  |
| Support automated paper trading                       | When enabled, the bot evaluates each newly closed candle once and attempts an eligible simulated order.              |
| Simulate order execution and account updates          | BUY and SELL orders update virtual balances and account for the simulated fee.                                       |
| Maintain a trade execution history                    | Journal records timestamp, side, price, quantity, forecast movement, fee, execution source, and post-trade balances. |
| Provide trading controls                              | Start Automation, Stop Automation, manual BUY/SELL, and Reset Wallet controls.                                       |
| Visualize forecasting and LSTM behavior               | Forecast chart, gate diagnostics, recurrent-state values, and an interactive unrolled LSTM sequence graph.           |
| Document setup, parameters, and results               | This README describes the workflow, configuration, local setup, testing, limitations, and screenshot evidence.       |

## Features

### Market intelligence

- BTC/USDT market data from Binance public endpoints.
- Live last-trade updates through a public WebSocket stream.
- Historical candlestick data through the public klines REST endpoint.
- Supported intervals: 1 second, 1 minute, 5 minutes, 15 minutes, and 1 hour.
- Separate status and display treatment for live trade ticks and completed candles.
- Automatic fallback to 1-minute candles when the requested 1-second history is unavailable or insufficient.

### LSTM model laboratory

- Browser-based TinyLSTM implementation with forget, input, candidate, and output gates.
- Backpropagation through time (BPTT) training.
- Sliding-window training samples based on normalized percentage returns.
- Recursive 20-step forecast projection.
- Forecast chart distinguishes historical market observations from the model projection.
- Gate monitor exposes the latest forward-pass gate values and recurrent cell/hidden states.
- Interactive unrolled network visualization allows inspection of sequential model states.

### Paper-trading workstation

- Initial virtual balance of 10,000 USDT and 0 BTC.
- Editable order quantity and BUY/SELL thresholds.
- Manual simulated BUY and SELL orders.
- Optional automated execution on newly closed candles.
- Start and Stop automation controls.
- Simulated transaction fees.
- Execution feedback explains fills, HOLD decisions, stopped automation, and wallet-ineligible signals.
- Trade activity journal records the details of successful simulated fills.
- Reset Wallet restores the initial account state and clears session history.

### Interface

- Responsive workstation layout.
- Midnight and Daylight themes.
- Keyboard focus visibility and reduced-motion support.
- Navigation between overview, market intelligence, model laboratory, paper trading, and trade activity.

## System architecture

| File                         | Responsibility                                                                                                                                                               |
| ---------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `index.html`                 | Application layout, navigation, portfolio metrics, model panels, trading controls, and trade journal.                                                                        |
| `styles.css`                 | Responsive interface, visual design tokens, Midnight/Daylight themes, and accessibility styling.                                                                             |
| `app.js`                     | Market-data connections, candle handling, model training and forecasting orchestration, signal classification, paper-wallet accounting, simulated execution, and UI updates. |
| `tiny-lstm.js`               | Compact JavaScript LSTM cell, forward pass, recurrent-state cache, and BPTT training.                                                                                        |
| `unroll-graph.js`            | Interactive canvas rendering of the unrolled LSTM sequence and its recurrent states.                                                                                         |
| `tests/tiny-lstm.test.mjs`   | Automated tests for forward-pass state values, finite model parameters after training, and safe handling of invalid training targets.                                        |
| `.github/workflows/test.yml` | Continuous integration workflow for the automated test suite and JavaScript checks.                                                                                          |
| `PRODUCT.md`                 | Product purpose, users, constraints, and product principles.                                                                                                                 |
| `screenshots/`               | Browser evidence captured for the laboratory submission.                                                                                                                     |

The TinyLSTM is a deliberately small educational model adapted from the reference project. It is intended to demonstrate a forecasting workflow and model internals, not to provide a validated trading strategy.

## Market data and forecasting workflow

1. The application opens a public Binance BTCUSDT trade WebSocket for the live last-trade display.
2. It requests historical klines from the public Binance `/api/v3/klines` endpoint. No authentication credentials are sent.
3. The currently forming candle is excluded. Model training and automated decisions use completed candles only.
4. The close-price series is converted into percentage returns.
5. Returns are normalized using the mean and standard deviation of the training sample.
6. Overlapping sequences of 20 normalized returns are prepared as training inputs, with the following return used as the target.
7. The TinyLSTM is trained for 30 epochs at a learning rate of 0.005 when a new completed candle is processed.
8. The trained model recursively feeds its predicted returns back into the sequence to generate a 20-step projection.
9. The projected endpoint is compared with the latest completed candle close to calculate the forecast percentage movement.
10. The movement is classified as BUY, SELL, or HOLD according to the configured thresholds.
11. If automation is running, the bot evaluates the new completed candle once and attempts an eligible simulated order at that candle's close.

The model signal and wallet eligibility are separate. For example, a BUY signal may be generated even when the virtual wallet cannot afford the configured order; in that case, the application reports that execution was skipped rather than recording a fill.

### Live tick versus completed candle

The live WebSocket trade tick is used for the current market headline and mark-to-market portfolio valuation. Simulated manual and automated orders use the latest completed candle close as their execution reference. These prices can differ because a live tick may arrive while the current candle is still forming.

The historical candle polling interval adapts to the selected timeframe to avoid repeatedly requesting unchanged data. If 1-second history is unavailable or does not contain enough completed candles for training, the application falls back to 1-minute candles and reports the effective interval.

## Trading strategy and simulation rules

### Signal classification

The forecast movement is compared with two editable percentage thresholds:

| Forecast movement              | Model signal |
| ------------------------------ | ------------ |
| At or above the BUY threshold  | BUY          |
| At or below the SELL threshold | SELL         |
| Between the thresholds         | HOLD         |

The default thresholds are +0.05% for BUY and -0.05% for SELL. The labels are rule-based classifications of the model's projected endpoint; they are not confidence scores.

### Automated execution

- Automation is off until the user explicitly starts it.
- Starting automation does not immediately trade on the already-processed candle. The bot waits for a newly closed candle.
- Each newly evaluated closed candle is processed at most once by the bot.
- BUY orders are placed only when the virtual USDT balance can cover the order value and simulated fee.
- SELL orders require an available BTC position. If the remaining position is smaller than the configured order quantity, the bot can sell the remaining quantity.
- HOLD signals do not create orders.
- Stopping automation prevents subsequent bot-initiated orders. Manual simulated orders remain a separate user action.
- Only successful simulated fills are added to the trade journal.

### Manual execution

The manual BUY and SELL controls use the latest completed candle close as the execution reference. The controls are disabled when the selected order quantity cannot be funded or when the wallet does not contain enough BTC for the requested sale.

## Portfolio accounting

The virtual account starts with:

- **USDT:** 10,000.00
- **BTC:** 0.000000

Order accounting:

- **BUY:** subtract `execution price × quantity + fee` from virtual USDT and add the purchased quantity to virtual BTC.
- **SELL:** subtract the sold quantity from virtual BTC and add `execution price × quantity - fee` to virtual USDT.

Portfolio calculations:

```text
Portfolio equity = USDT balance + (BTC balance × latest observed trade price)
Net PnL          = Portfolio equity − 10,000 USDT
```

If a live trade tick has not yet been received, the latest completed candle close is used as the valuation-price fallback. The journal records the execution price, quantity, simulated fee, forecast movement, execution source (manual or bot), and the USDT/BTC balances after the fill.

The wallet and journal are stored in page memory. Refreshing or reopening the page creates a new session with the original dummy balance. Reset Wallet also stops automation, restores 10,000 USDT and 0 BTC, and clears the current session's journal.

## Configuration and default parameters

| Parameter                         |                                                     Default |
| --------------------------------- | ----------------------------------------------------------: |
| Trading pair                      |                                                     BTCUSDT |
| Requested default candle interval |                                                    1 second |
| Supported candle intervals        |                                         1s, 1m, 5m, 15m, 1h |
| Fallback interval                 | 1 minute, when 1-second data is unavailable or insufficient |
| Historical candle count requested |                                                         300 |
| LSTM input window                 |                                                  20 returns |
| Forecast horizon                  |                                                    20 steps |
| Training epochs                   |                                                          30 |
| Learning rate                     |                                                       0.005 |
| BUY threshold                     |                                                      +0.05% |
| SELL threshold                    |                                                      -0.05% |
| Starting virtual USDT             |                                                   10,000.00 |
| Starting virtual BTC              |                                                           0 |
| Default order quantity            |                                                    0.01 BTC |
| Simulated fee                     |                                             0.10% per order |

BUY/SELL thresholds and order quantity can be adjusted in the dashboard. The candle interval can also be changed using the market panel's interval selector.

## Getting started

### Requirements

- A modern desktop or mobile browser with JavaScript modules and WebSocket support.
- Python 3 or another local static HTTP server.
- Internet access for Binance public market data.
- Node.js for running the automated test suite (Node.js 20 or newer is recommended).

No database, API key, exchange account, external testnet, package installation, or secret configuration is required to run the browser application.

### Run locally

Clone the repository:

```bash
git clone https://github.com/poltergit/lstm-pulse.git
cd lstm-pulse
```

Start a local static HTTP server:

```bash
python -m http.server 8000
```

Open the application:

[http://localhost:8000](http://localhost:8000)

> Do not open `index.html` directly from the filesystem. The application uses JavaScript ES modules, which should be served from an HTTP origin.

To stop the local server, return to the terminal and press `Ctrl + C`.

## How to use the application

1. Start the local server and open the dashboard in a browser.
2. Wait for the live market connection and historical candle data to initialize.
3. Confirm the dummy wallet begins at **10,000.00 USDT** and **0 BTC**.
4. Select a supported candle interval. The default is 1 second; the application may use the 1-minute fallback if necessary.
5. Wait for the model to train and for its forecast and diagnostics to become available.
6. Review the historical chart, 20-step projection, signal monitor, gate values, and unrolled LSTM sequence.
7. Adjust the BUY/SELL thresholds or order quantity if desired.
8. Use manual BUY/SELL to demonstrate individual simulated orders, or select Start Automation to enable bot execution on newly closed candles.
9. Review the paper-trading feedback and trade activity journal. Confirm that recorded fills include the execution details and updated virtual balances.
10. Select Stop Automation to stop bot-initiated orders.
11. Select Reset Wallet to stop automation, restore the starting dummy account, and clear the session history.

## Testing and verification

### Automated tests

The repository includes a Node.js test suite. From the project root, run:

```bash
npm test
```

The current tests cover:

- Forward-pass output and one cached recurrent state per input timestep.
- Finite forget, input, output, cell, and hidden-state values.
- Finite model parameters and predictions after repeated BPTT training.
- Safe handling of a non-finite training target.

The GitHub Actions workflow also runs the project's automated checks on repository changes. Check the **Actions** tab in GitHub for the latest workflow result.

### Browser verification

For a complete demonstration, verify the following in a real browser session:

- [ ] Initial wallet displays 10,000 USDT and 0 BTC.
- [ ] Live trade data and historical candle data report their connection/availability states.
- [ ] Forecast chart and model diagnostics populate after a real model forward pass.
- [ ] Manual BUY and SELL update the wallet and append journal entries.
- [ ] Automated execution evaluates newly closed candles only while automation is running.
- [ ] Stop Automation prevents further bot-initiated orders.
- [ ] Reset Wallet restores 10,000 USDT and 0 BTC, stops the bot, and clears the journal.
- [ ] The three required screenshot evidence views are present and readable.

The screenshots included with the submission evidence bundle were extracted from the supplied local-browser screen recording. They document the initial portfolio, a paper-trading journal view, the forecast view, and the unrolled network view. They are evidence of the recorded session, not a claim that every checklist item above was independently retested.

## Submission screenshots

The required evidence is organized in the `screenshots/` directory. The screenshots are captured browser frames from the submitted screen recording, not mockups or generated interface images.

### 1. Dummy account and portfolio summary

Shows the initial virtual wallet, portfolio equity, available USDT, BTC position, and PnL.

![LSTM-Pulse initial portfolio](screenshots/01-portfolio.png)

### 2. Simulated trade execution history

Shows the paper-trading activity and execution journal from the recorded session.

![LSTM-Pulse paper-trading history](screenshots/02-trade-history.png)

### 3. Forecast chart and model output

Shows the BTC/USDT historical chart, forecast projection, and signal monitor.

![LSTM-Pulse forecast and signal monitor](screenshots/03-lstm-forecast.png)

### 4. Unrolled LSTM network (additional model evidence)

Shows the sequence-level LSTM visualization and recurrent states.

![LSTM-Pulse unrolled LSTM network](screenshots/04-unrolled-network.png)

**Evidence note:** The screenshots are frames extracted from the uploaded browser recording. The initial portfolio image shows the starting dummy balance. The trading-history image documents the visible journal state in that recording. The forecast and network images document the model interface. Do not interpret these screenshots as proof of tests that were not shown in the recording.

## Limitations and safety

- This is an educational laboratory project, not a production trading system or financial product.
- BUY/SELL/HOLD outputs are experimental threshold classifications. They are not investment recommendations and should not be interpreted as reliable predictions.
- Forecast confidence is not calibrated.
- The TinyLSTM is intentionally small and has not been established as a model that generalizes to unseen market conditions.
- The rolling MAPE diagnostic compares recorded one-step predictions with subsequent closed-candle values and a repeat-last-close baseline. It is a limited diagnostic, not proof of model quality or profitability.
- Public market-data services may be unavailable, delayed, rate-limited, or inaccessible depending on network and regional conditions.
- The virtual wallet and trade history are session-local and are not persisted to a database.
- No real cryptocurrency is bought, sold, transferred, or held by this application. No exchange credentials or API keys are required or supported.

## Repository structure

```text
lstm-pulse/
├── .github/
│   └── workflows/
│       └── test.yml
├── screenshots/
│   ├── README.md
│   ├── 01-portfolio.png
│   ├── 02-trade-history.png
│   ├── 03-lstm-forecast.png
│   └── 04-unrolled-network.png
├── tests/
│   └── tiny-lstm.test.mjs
├── app.js
├── index.html
├── package.json
├── PRODUCT.md
├── README.md
├── styles.css
├── tiny-lstm.js
└── unroll-graph.js
```

## Submission information

- **Repository:** [https://github.com/poltergit/lstm-pulse](https://github.com/poltergit/lstm-pulse)
- **Branch:** `main`
- **Course ID:** 9867
- **Section:** 2
- **Submission platform:** MOLE

### Final submission checklist

- [x] Public GitHub repository and source code.
- [x] README setup instructions, architecture, workflow, parameters, limitations, and safety boundary.
- [x] JavaScript dummy wallet initialized to 10,000 USDT and 0 BTC.
- [x] Portfolio balance, equity, and PnL tracking.
- [x] Reset, manual paper trading, and automated Start/Stop controls.
- [x] Configurable BUY/SELL thresholds and simulated order fees.
- [x] Trade journal with execution and post-trade account details.
- [x] LSTM forecast chart, gate diagnostics, and unrolled network visualization.
- [x] Browser screenshots extracted from the supplied screen recording and packaged as submission evidence.
- [ ] Extract the screenshot evidence ZIP into the repository's `screenshots/` folder and commit the image files to GitHub.
- [ ] Run `npm test` locally and confirm the result before final submission.
- [ ] Verify Reset Wallet and Stop Automation in the browser if not already demonstrated.
- [ ] Confirm the GitHub Actions workflow is green on the final `main` commit.
- [ ] Submit the repository URL through MOLE (Course ID 9867, Section 2).

---

**LSTM-Pulse — Observe. Model. Understand.**  
A student-built forecasting and paper-trading laboratory. Simulation only.
