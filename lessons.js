// The facts and rules behind the one-minute lessons. No DOM in here, so the tests can
// check that every lesson's story matches its numbers.
import { Z05, rng, gaussian, luck } from './stats.js';

// ---------- sample size ----------
export const CROWD = {
  old: 0.20, better: 0.22, slightlyBetter: 0.21,
  perDay: 250, // customers on each side, each day
  steps: [250, 500, 1000, 2000, 3000, 4000, 5000, 6500, 8000, 10000, 15000, 25000, 40000],
  enough: 6500, tooMany: 15000,
};

// ---------- statistical significance ----------
// `change` in sales and its standard error `se`, both in percent. The bakery has said
// up front that a change under WORTH isn't worth the bother.
export const WORTH = 3;
export const FINDINGS = [
  { idea: 'A pinch of sea salt', change: 8, se: 2, answer: 'ship',
    why: 'Even the low end of the range beats 3%. Salt it.' },
  { idea: 'Slightly rounder plates', change: 0.4, se: 0.15, answer: 'drop',
    why: 'It’s stamped, so it’s probably real. It’s also tiny: even the high end is under 1%. Real isn’t the same as worth it.' },
  { idea: 'A hint of orange', change: 6, se: 5, answer: 'wait',
    why: 'No stamp doesn’t mean no difference. This range runs from a loss to a triumph. You just don’t know yet.' },
  { idea: 'Half the sugar', change: -6, se: 2, answer: 'drop',
    why: 'Stamped, and worse. The stamp doesn’t care which way it went.' },
  { idea: 'A new font on the menu', change: 0.1, se: 0.35, answer: 'drop',
    why: 'The whole range sits close to zero. This time you did learn something: it hardly matters.' },
].map(f => ({ ...f, low: f.change - Z05 * f.se, high: f.change + Z05 * f.se, p: luck(f.change / f.se), stamped: luck(f.change / f.se) < 0.05 }));

// ---------- correlation and causation ----------
// Each dot is a day (or a customer). A hidden cause pushes sales up by `pull`, and also
// makes the thing we noticed more likely. The thing itself adds `effect`, often zero.
export const CLAIMS = [
  { seed: 17, pull: 34, effect: 0, works: false, unit: 'day',
    seen: 'On days the umbrella stand is full, we sell far more soufflés.',
    ask: 'Madame Pouf wants to fill the stand with umbrellas every morning. Will that sell more?',
    sides: ['Stand empty', 'Stand full'], hidden: 'Rainy day', plain: 'Dry day',
    truth: 'It was the rain. Rain fills the stand, and rain sends people in for something warm. The umbrellas did nothing.' },
  { seed: 6, pull: 38, effect: 0, works: false, unit: 'customer',
    seen: 'Customers with a loyalty card spend far more than customers without one.',
    ask: 'So let’s give every customer a card. Will they spend more?',
    sides: ['No card', 'Card'], hidden: 'Soufflé fan', plain: 'Everyone else',
    truth: 'It was the fans. They took a card because they already loved soufflés. A card doesn’t turn anyone else into a fan.' },
  { seed: 18, pull: 22, effect: 14, works: true, unit: 'day',
    seen: 'On days we bake with the windows open, we sell far more soufflés.',
    ask: 'Let’s open the windows every day. Will that sell more?',
    sides: ['Windows shut', 'Windows open'], hidden: 'Market day', plain: 'Quiet day',
    truth: 'Part of the gap was market days, when the street is busy and the kitchen is hot. The rest is real: the smell pulls people in. The true effect is just smaller than it looked.' },
];
export const DOTS = 160;

// Two views of the same place: what we noticed, and what a coin flip shows.
export function watchAndFlip({ seed, pull, effect }) {
  const random = rng(seed), normal = gaussian(random);
  return Array.from({ length: DOTS }, () => {
    const hidden = random() < 0.5, base = 50 + (hidden ? pull : 0) + 9 * normal();
    const noticed = random() < (hidden ? 0.88 : 0.12), flipped = random() < 0.5;
    return { hidden, noticed, flipped, seen: base + (noticed ? effect : 0), tested: base + (flipped ? effect : 0) };
  });
}
// Average on each side, the gap, and how often luck alone would make a gap that big.
export function compare(dots, side, value) {
  const [off, on] = [false, true].map(s => dots.filter(d => d[side] === s).map(d => d[value]));
  const mean = v => v.reduce((a, b) => a + b, 0) / v.length;
  const vari = v => { const m = mean(v); return v.reduce((a, b) => a + (b - m) ** 2, 0) / (v.length - 1) / v.length; };
  const gap = mean(on) - mean(off);
  return { off: mean(off), on: mean(on), gap, p: luck(gap / Math.sqrt(vari(on) + vari(off))) };
}

// ---------- guardrails ----------
// `limit` is the worst value we agreed to accept before the test. `worse` says which
// direction hurts. All numbers belong to the made-up bakery.
export const IDEAS = [
  { idea: 'Turn the oven up', goal: 'Served per hour', aim: 'serve more soufflés per hour', got: 'You served 12% more per hour.', now: 'Burnt soufflés went from 2% to 9%. You’d set the limit at 3%.', win: 12, worse: 'up',
    guards: [
      { name: 'Burnt soufflés', before: 2, after: 9, limit: 3, unit: '%', right: true },
      { name: 'Napkins used', calm: 'Napkins are fine.' },
      { name: 'Photos posted', calm: 'Lovely photos, very smoky.' }],
    missed: 'Meanwhile 9 in 100 soufflés came out burnt, up from 2, and nobody was watching.',
    ship: 'Faster, and 9 in 100 arrive as charcoal. You’d agreed on 3 at most.',
    hold: 'Faster soufflés are no use if 9 in 100 come out as charcoal. The guardrail caught it.' },
  { idea: 'Ask everyone “Add a cookie?”', goal: 'Spend per customer', aim: 'get each customer to spend more', got: 'Each customer spent 7% more.', now: 'People leaving the queue went from 4% to 4.3%. You’d set the limit at 5%.', win: 7, worse: 'up',
    guards: [
      { name: 'Cookie roundness', calm: 'Perfectly round. Nobody asked.' },
      { name: 'People leaving the queue', before: 4, after: 4.3, limit: 5, unit: '%', right: true },
      { name: 'Flour deliveries', calm: 'The flour is on time.' }],
    missed: 'The risk here was a slow queue. It was fine this time, 4.3% left against a limit of 5%, but you’d never have known.',
    ship: 'A few more people left the queue, but well inside the limit you set. That’s what the limit is for.',
    hold: 'The queue got slightly worse but stayed inside the limit you set. If you hold everything that wobbles, nothing ever ships.' },
  { idea: 'Buy one, get one free', goal: 'Soufflés sold', aim: 'sell more soufflés', got: 'You sold 58% more soufflés.', now: 'Profit per day fell 31%. You’d agreed to lose 5% at most.', win: 58, worse: 'down',
    guards: [
      { name: 'Happy customers', calm: 'Everyone is delighted. Of course they are.' },
      { name: 'Egg deliveries', calm: 'The eggs are holding up. The hens are tired.' },
      { name: 'Profit per day', before: 0, after: -31, limit: -5, unit: '%', right: true }],
    missed: 'Meanwhile profit fell 31%. You sold more soufflés than ever and paid people to eat them.',
    ship: 'Best sales week ever, and profit is down 31%. You’d agreed to lose 5% at most.',
    hold: 'A record week for soufflés and a terrible one for profit. The guardrail caught it.' },
].map(idea => { const g = idea.guards.find(x => x.right); return { ...idea, guard: g, safe: idea.worse === 'up' ? g.after <= g.limit : g.after >= g.limit }; });

// ---------- the menu ----------
export const MENU = [
  { id: '', name: 'Don’t Peek', about: 'Stopping early', time: '3 minutes',
    learned: 'Every early look gives luck another go. Wait for the timer, or use a rule built for peeking.' },
  { id: 'sample-size', name: 'How Many Tasters?', about: 'Sample size', time: '1 minute',
    learned: 'Decide the crowd before you bake. Half the difference needs four times the customers.' },
  { id: 'significance', name: 'The Luck Stamp', about: 'Statistical significance', time: '1 minute',
    learned: 'The stamp says luck alone would rarely do this. It doesn’t say the change is big. Read the range.' },
  { id: 'causation', name: 'Blame the Umbrella', about: 'Correlation and causation', time: '1 minute',
    learned: 'Two things moving together can share a hidden cause. A coin flip breaks the link.' },
  { id: 'guardrails', name: 'Burnt Bottoms', about: 'Guardrails', time: '1 minute',
    learned: 'A win on one dial can hide a loss on another. Pick guardrails and limits before you bake.' },
];
