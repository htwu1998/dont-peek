import test from 'node:test';
import assert from 'node:assert/strict';
import { Z05, rng, gaussian, luck, runTest, falseWinChance, sequentialBars, bakeBatch } from '../stats.js';

const RATES = { 1: 5.0, 2: 8.3, 5: 14.1, 10: 19.3, 20: 24.8, 50: 32.0 };
const TESTS = 200_000;

for (const [looks, want] of Object.entries(RATES)) {
  test(`${looks} evenly spaced looks: about ${want}% false wins`, () => {
    const normal = gaussian(rng(20240 + Number(looks)));
    let wins = 0;
    for (let i = 0; i < TESTS; i++) {
      if (runTest(Number(looks), 0, normal).some(z => Math.abs(z) > Z05)) wins++;
    }
    const simulated = 100 * wins / TESTS;
    const exact = 100 * falseWinChance(Array.from({ length: looks }, (_, i) => i + 1));
    console.log(`  ${looks} looks: simulated ${simulated.toFixed(2)}%, exact ${exact.toFixed(2)}%, target ${want}%`);
    assert.ok(Math.abs(simulated - want) < 0.5);
    assert.ok(Math.abs(exact - want) < 0.5);
  });
}

test('the luck reading matches known two-sided p-values', () => {
  for (const [z, p] of [[0, 1], [1, 0.317311], [1.959964, 0.05], [2.575829, 0.01], [-3, 0.0027]]) {
    assert.ok(Math.abs(luck(z) - p) < 1e-5, `z=${z}`);
  }
});

test('unevenly spaced peeks: exact chance matches simulation', () => {
  const days = [2, 3, 7, 14], normal = gaussian(rng(99));
  let wins = 0;
  for (let i = 0; i < TESTS; i++) {
    const z = runTest(14, 0, normal);
    if (days.some(d => Math.abs(z[d - 1]) > Z05)) wins++;
  }
  assert.ok(Math.abs(wins / TESTS - falseWinChance(days)) < 0.005);
});

// ---------- the glass door: Lan-DeMets alpha spending, O'Brien-Fleming type ----------
const evenly = looks => Array.from({ length: looks }, (_, i) => i + 1);

test('sequential bars match the published ones for 5 looks', () => {
  // University of Wisconsin, "Programs for Computing Group Sequential Boundaries
  // Using the Lan-DeMets Method". Ours are rounded up to 3 decimals.
  const published = [4.8769, 3.3569, 2.6803, 2.2898, 2.031];
  sequentialBars(evenly(5)).forEach((bar, k) => assert.ok(Math.abs(bar - published[k]) < 0.0015, `look ${k + 1}: ${bar}`));
});

for (const looks of [1, 2, 5, 10, 14, 20, 50]) {
  test(`glass door, ${looks} looks: false wins stay at or below 5%`, () => {
    const bars = sequentialBars(evenly(looks)), exact = falseWinChance(evenly(looks), bars);
    const { glass } = bakeBatch(TESTS, looks, 0, gaussian(rng(7000 + looks)), bars);
    const simulated = glass.filter(Boolean).length / TESTS;
    console.log(`  ${looks} looks: glass door simulated ${(100 * simulated).toFixed(2)}%, exact ${(100 * exact).toFixed(3)}%`);
    assert.ok(exact <= 0.05, 'the exact chance is never above 5%');
    // A simulation wobbles around the exact value, so it gets three standard errors.
    assert.ok(simulated <= 0.05 + 3 * Math.sqrt(0.05 * 0.95 / TESTS));
  });
}

test('glass door holds when the peeks come on odd days', () => {
  for (const days of [[2, 3, 7, 14], [1, 14], [9, 10, 11, 12, 13, 14], [5]]) {
    assert.ok(falseWinChance(days, sequentialBars(days, 14)) <= 0.05);
  }
});

test('the cost: glass calls real winners later than careless peeking, and before the end', () => {
  const looks = 14, day = calls => { const on = calls.filter(Boolean); return on.reduce((a, b) => a + b, 0) / on.length; };
  const real = bakeBatch(TESTS, looks, 2.8016, gaussian(rng(11)), sequentialBars(evenly(looks)));
  assert.ok(day(real.peeker) < day(real.glass) && day(real.glass) < 14);
  assert.ok(Math.abs(real.patient.filter(Boolean).length / TESTS - 0.8) < 0.005, 'one look finds 80%');
  assert.ok(real.swell > 1.3, 'early winners look bigger than they are');
});
