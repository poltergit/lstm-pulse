import test from "node:test";
import assert from "node:assert/strict";
import { TinyLSTM } from "../tiny-lstm.js";

test("forward pass returns one output and a state cache for each timestep", () => {
  const model = new TinyLSTM(() => 0.61);
  const sequence = [0.12, -0.08, 0.03, 0.15, -0.02];
  const result = model.forward(sequence);
  assert.equal(result.cache.length, sequence.length);
  assert.ok(Number.isFinite(result.yPred));
  for (const step of result.cache) {
    for (const key of ["f", "i", "cTilde", "o", "c", "h"]) {
      assert.ok(Number.isFinite(step[key]), key + " must be finite");
    }
    assert.ok(step.f >= 0 && step.f <= 1);
    assert.ok(step.i >= 0 && step.i <= 1);
    assert.ok(step.o >= 0 && step.o <= 1);
  }
});

test("BPTT training preserves finite parameters and predictions", () => {
  const model = new TinyLSTM(() => 0.42);
  const sequence = Array.from({ length: 20 }, (_, i) => Math.sin(i / 3));
  for (let epoch = 0; epoch < 30; epoch++) model.trainStep(sequence, 0.17, 0.005);
  const prediction = model.forward(sequence).yPred;
  assert.ok(Number.isFinite(prediction));
  for (const value of [...model.wf, ...model.wi, ...model.wc, ...model.wo, model.wy, model.by,
    model.bf, model.bi, model.bc, model.bo]) assert.ok(Number.isFinite(value));
});

test("invalid training target is ignored safely", () => {
  const model = new TinyLSTM(() => 0.5);
  const before = model.forward([0.1, 0.2]).yPred;
  model.trainStep([0.1, 0.2], Number.NaN, 0.005);
  assert.equal(model.forward([0.1, 0.2]).yPred, before);
});
