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

// Exact chance that a test with NO real difference passes the bar on at least one
// of the given days, if you look on those days and stop at the first winner.
// Carries the density of S from look to look (Armitage, McPherson & Rowe, 1969).
export function falseWinChance(lookDays, bar = Z05) {
  const days = [...new Set(lookDays)].sort((a, b) => a - b);
  if (!days.length) return 0;
  const N = 200; // Simpson intervals
  const phi = (x, v) => Math.exp(-x * x / (2 * v)) / Math.sqrt(2 * Math.PI * v);
  const grid = day => {
    const top = bar * Math.sqrt(day), h = 2 * top / N;
    return Array.from({ length: N + 1 }, (_, i) =>
      [-top + i * h, (i === 0 || i === N ? 1 : i % 2 ? 4 : 2) * h / 3]);
  };
  let at = grid(days[0]);
  let density = at.map(([x]) => phi(x, days[0]));
  for (let k = 1; k < days.length; k++) {
    const next = grid(days[k]), gap = days[k] - days[k - 1];
    density = next.map(([y]) => at.reduce((sum, [x, w], i) => sum + w * density[i] * phi(y - x, gap), 0));
    at = next;
  }
  return 1 - at.reduce((sum, [, w], i) => sum + w * density[i], 0);
}
