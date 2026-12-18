// Adapted from the educational reference implementation:
// https://github.com/msuiit-ph/BZUI-LSTM-BTCUSDT
// Original model: a single-cell, scalar-input LSTM trained with BPTT.
// Kept separate so the forecasting engine can be reviewed independently.

const sigmoid = (x) => 1 / (1 + Math.exp(-x));
const dSigmoid = (y) => y * (1 - y);
const tanh = (x) => Math.tanh(x);
const dTanh = (y) => 1 - y * y;

export class TinyLSTM {
  constructor(random = Math.random) {
    const rand = () => (random() - 0.5) * 0.5;
    this.wf = [rand(), rand()]; this.bf = 0;
    this.wi = [rand(), rand()]; this.bi = 0;
    this.wc = [rand(), rand()]; this.bc = 0;
    this.wo = [rand(), rand()]; this.bo = 0;
    this.wy = rand(); this.by = 0;
  }

  forward(sequence) {
    let h = 0, c = 0;
    const cache = [];
    for (const x of sequence) {
      const hPrev = h, cPrev = c;
      const f = sigmoid(this.wf[0] * hPrev + this.wf[1] * x + this.bf);
      const i = sigmoid(this.wi[0] * hPrev + this.wi[1] * x + this.bi);
      const cTilde = tanh(this.wc[0] * hPrev + this.wc[1] * x + this.bc);
      const o = sigmoid(this.wo[0] * hPrev + this.wo[1] * x + this.bo);
      c = f * cPrev + i * cTilde;
      const tanhC = tanh(c);
      h = o * tanhC;
      cache.push({ x, hPrev, cPrev, f, i, cTilde, o, c, tanhC, h });
    }
    return { yPred: this.wy * h + this.by, cache };
  }

  trainStep(sequence, target, lr = 0.005) {
    if (!sequence.length || !Number.isFinite(target)) return;
    const { yPred, cache } = this.forward(sequence);
    const error = yPred - target;
    const lastH = cache[cache.length - 1].h;
    this.wy -= lr * error * lastH;
    this.by -= lr * error;
    let dhNext = error * this.wy, dcNext = 0;
    for (let t = cache.length - 1; t >= 0; t--) {
      const { x, hPrev, cPrev, f, i, cTilde, o, tanhC } = cache[t];
      const doGate = dhNext * tanhC * dSigmoid(o);
      const dc = dhNext * o * dTanh(tanhC) + dcNext;
      const dfGate = dc * cPrev * dSigmoid(f);
      const diGate = dc * cTilde * dSigmoid(i);
      const dcTilde = dc * i * dTanh(cTilde);
      this.wf[0] -= lr * dfGate * hPrev; this.wf[1] -= lr * dfGate * x; this.bf -= lr * dfGate;
      this.wi[0] -= lr * diGate * hPrev; this.wi[1] -= lr * diGate * x; this.bi -= lr * diGate;
      this.wc[0] -= lr * dcTilde * hPrev; this.wc[1] -= lr * dcTilde * x; this.bc -= lr * dcTilde;
      this.wo[0] -= lr * doGate * hPrev; this.wo[1] -= lr * doGate * x; this.bo -= lr * doGate;
      dhNext = dfGate * this.wf[0] + diGate * this.wi[0] + dcTilde * this.wc[0] + doGate * this.wo[0];
      dcNext = dc * f;
    }
  }
}
