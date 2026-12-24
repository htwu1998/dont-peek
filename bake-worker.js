// Bakes the big batches off the main thread, so the page never stutters.
import { rng, gaussian, falseWinChance, sequentialBars, bakeBatch } from './stats.js';

const COUNT = 1000;
const REAL = 2.8016; // a real difference that one look at the end finds 80% of the time

const found = calls => {
  const days = [...calls].filter(Boolean);
  return { found: days.length, look: days.reduce((a, b) => a + b, 0) / (days.length || 1) };
};

onmessage = ({ data: { id, looks, seed } }) => {
  const days = Array.from({ length: looks }, (_, i) => i + 1), normal = gaussian(rng(seed));
  const bars = sequentialBars(days);
  const duds = bakeBatch(COUNT, looks, 0, normal, bars), real = bakeBatch(COUNT, looks, REAL, normal, bars);
  postMessage({
    id, looks, bars, duds, swell: real.swell, longRun: falseWinChance(days),
    real: { peeker: found(real.peeker), glass: found(real.glass), patient: found(real.patient) },
  });
};
