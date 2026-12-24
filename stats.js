// The statistics behind Don't Peek. No DOM in here, so the page, the worker and
// the tests all run exactly the same code.
//
// Model: each day adds one independent, normally distributed result to the gap
// between A and B. After t days the running total S has variance t, and
// z = S / sqrt(t). With no real difference the mean is zero.

export const Z05 = 1.959963984540054; // two-sided 5% bar

// Small, fast, seedable random numbers (sfc32), so any round can be replayed.
export function rng(seed) {
  let a = seed >>> 0, b = 0x9e3779b9, c = 0x243f6a88, d = 1;
  const next = () => {
    const t = (((a + b) | 0) + d) | 0;
    d = (d + 1) | 0;
    a = b ^ (b >>> 9);
    b = (c + (c << 3)) | 0;
    c = ((c << 21) | (c >>> 11)) + t | 0;
    return (t >>> 0) / 4294967296;
  };
  for (let i = 0; i < 16; i++) next();
  return next;
}

// Standard normal draws (Marsaglia polar method).
export function gaussian(random) {
  let spare = null;
  return () => {
    if (spare !== null) { const s = spare; spare = null; return s; }
    let u, v, s;
    do { u = 2 * random() - 1; v = 2 * random() - 1; s = u * u + v * v; } while (s >= 1 || s === 0);
    const m = Math.sqrt(-2 * Math.log(s) / s);
    spare = v * m;
    return u * m;
  };
}

// Upper-tail normal probability (Numerical Recipes erfc, relative error < 1.2e-7).
function upperTail(z) {
  const x = Math.abs(z) / Math.SQRT2, t = 1 / (1 + 0.5 * x);
  const e = t * Math.exp(-x * x - 1.26551223 + t * (1.00002368 + t * (0.37409196 + t * (0.09678418 +
    t * (-0.18628806 + t * (0.27886807 + t * (-1.13520398 + t * (1.48851587 +
    t * (-0.82215223 + t * 0.17087277)))))))));
  return z >= 0 ? e / 2 : 1 - e / 2;
}

// Two-sided p-value: how often luck alone would make a gap at least this big.
export const luck = z => 2 * upperTail(Math.abs(z));

// ---------- how big a crowd ----------
// Shares of customers who buy: p1 with the old recipe, p2 with the new one.
const spread = (p1, p2) => Math.sqrt(p1 * (1 - p1) + p2 * (1 - p2));
export const driftFor = (p1, p2, perSide) => (p2 - p1) * Math.sqrt(perSide) / spread(p1, p2);

// Chance that one look, with `perSide` customers on each side, finds the real winner
// (the right side ahead and past the two-sided 5% bar).
export const chanceToFind = (p1, p2, perSide) => upperTail(Z05 - driftFor(p1, p2, perSide));

// One test. `drift` is the average z on the last day: 0 means no real difference.
export function runTest(days, drift, normal) {
  const z = [], step = drift / Math.sqrt(days);
  let sum = 0;
  for (let t = 1; t <= days; t++) {
    sum += normal() + step;
    z.push(sum / Math.sqrt(t));
  }
  return z;
}

// ---------- exact chances ----------
// Follows the density of the running total S from look to look, keeping only the
// tests that have not been called yet (Armitage, McPherson & Rowe, 1969).
const N = 200; // Simpson intervals
const TOP = 8; // a bar higher than this is as good as a locked door
const phi = (x, v) => Math.exp(-x * x / (2 * v)) / Math.sqrt(2 * Math.PI * v);

function walk(days, barAt) {
  let points = [[0, 1]], at = 0, spent = 0;
  const bars = [], cumulative = [];
  days.forEach((day, k) => {
    const sd = Math.sqrt(day - at), root = Math.sqrt(day);
    // Chance of passing `bar` for the first time at this look.
    const exit = bar => points.reduce((sum, [x, mass]) =>
      sum + mass * (upperTail((bar * root - x) / sd) + upperTail((bar * root + x) / sd)), 0);
    const bar = Math.min(TOP, barAt(k, exit, spent));
    spent += exit(bar);
    bars.push(bar); cumulative.push(spent);
    if (k === days.length - 1) return;
    const top = bar * root, h = 2 * top / N, before = points, gap = day - at;
    points = Array.from({ length: N + 1 }, (_, i) => {
      const y = -top + i * h, w = (i === 0 || i === N ? 1 : i % 2 ? 4 : 2) * h / 3;
      return [y, w * before.reduce((sum, [x, mass]) => sum + mass * phi(y - x, gap), 0)];
    });
    at = day;
  });
  return { bars, cumulative, chance: spent };
}
const inOrder = days => [...new Set(days)].sort((a, b) => a - b);

// Chance that a test with NO real difference passes the bar on at least one of the
// given days, if you look on those days and stop at the first winner. `bar` is one
// number for every look, or a list with one bar per look.
export function falseWinChance(lookDays, bar = Z05) {
  const days = inOrder(lookDays);
  return days.length ? walk(days, k => (Array.isArray(bar) ? bar[k] : bar)).chance : 0;
}

// ---------- the fix: alpha spending ----------
// Lan & DeMets (1983), with their O'Brien-Fleming-type spending function. The 5%
// risk of a false win is a budget. Very little of it may be spent early, and all of
// it is spent by the planned end, however many looks there are and whenever they come.
const zFor = tail => { // the z with this much probability above it
  let lo = 0, hi = 10;
  for (let i = 0; i < 60; i++) { const mid = (lo + hi) / 2; if (upperTail(mid) > tail) lo = mid; else hi = mid; }
  return hi;
};
const Z_SIDE = zFor(0.0125);
export const budget = share => 4 * upperTail(Z_SIDE / Math.sqrt(share)); // two sides, 5% in all

// The bar |z| must pass at each look. Bars are rounded up to 3 decimals, so the exact
// chance of a false win never goes over 5%.
export function sequentialBars(lookDays, lastDay = Math.max(...lookDays)) {
  const days = inOrder(lookDays);
  return walk(days, (k, exit, spent) => {
    const allowed = budget(days[k] / lastDay) - spent;
    let lo = 0, hi = TOP;
    if (exit(hi) >= allowed) return TOP;
    for (let i = 0; i < 40; i++) { const mid = (lo + hi) / 2; if (exit(mid) > allowed) lo = mid; else hi = mid; }
    return Math.ceil(hi * 1000) / 1000;
  }).bars;
}

// ---------- baking a big batch ----------
// Runs `count` tests with evenly spaced looks and records, for each one, the look at
// which each baker calls it (0 means never). The three bakers share the same tests.
// When there is a real difference, calling the wrong side does not count as finding it.
export function bakeBatch(count, looks, drift, normal, bars) {
  const peeker = new Uint8Array(count), patient = new Uint8Array(count), glass = new Uint8Array(count);
  let seen = 0, called = 0;
  for (let i = 0; i < count; i++) {
    const z = runTest(looks, drift, normal);
    const right = k => (k && drift && z[k - 1] * drift < 0 ? 0 : k);
    const a = right(z.findIndex(v => Math.abs(v) > Z05) + 1);
    peeker[i] = a;
    glass[i] = right(z.findIndex((v, k) => Math.abs(v) > bars[k]) + 1);
    patient[i] = right(Math.abs(z[looks - 1]) > Z05 ? looks : 0);
    // How big the lead looked when the peeker called it, next to its true size.
    if (drift && a) { seen += z[a - 1] / Math.sqrt(a / looks) / drift; called++; }
  }
  return { peeker, patient, glass, swell: called ? seen / called : 0 };
}
