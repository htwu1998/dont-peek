import test from 'node:test';
import assert from 'node:assert/strict';
import { Z05, rng, gaussian, luck, runTest, falseWinChance } from '../stats.js';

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
