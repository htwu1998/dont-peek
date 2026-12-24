import { Z05, rng, gaussian, luck, runTest, falseWinChance } from './stats.js';
import { X, W, shape } from './souffle.js';
import { openBatch } from './batch.js';
import { setUp, openMenu, openLesson, isLesson, finish } from './menu.js';

const DAYS = 14, ROUNDS = 4;
const DAY_MS = 1250, FAST_MS = 230;
// One day's noise in the gap, as a percentage of sales: 250 customers a side each
// day, about 1 in 5 buying, gives a standard error of 17.9% on day one.
const DAY_NOISE = 17.9;
const $ = id => document.getElementById(id);
const calm = matchMedia('(prefers-reduced-motion: reduce)');

const TESTS = [
  ['Pink boxes or blue boxes?', 'Pink', 'Blue'],
  ['A bell on the door, or no bell?', 'The bell', 'No bell'],
  ['A “fresh” sign or a “still warm” sign?', '“Fresh”', '“Still warm”'],
  ['Butter smell or vanilla smell?', 'Butter', 'Vanilla'],
  ['Accordion music or silence?', 'Accordion', 'Silence'],
  ['Cheese or chocolate in the window?', 'Cheese', 'Chocolate'],
];
const PEEK_LINES = [
  'Oh! Hello. Bit of a draft.',
  'Again? I was mid-rise.',
  'I’m a soufflé, not a slot machine.',
  'You know I can feel that, right?',
  'Every look gives luck another go.',
  'Shut. The. Door.',
  'This is how pancakes happen.',
  'I used to be tall.',
  'Tell my ramekin I love it.',
];
const NAGS = [
  'Madame Pouf: “It smells done. Is it done?”',
  'Madame Pouf: “A tiny look can’t hurt.”',
  'Madame Pouf: “I’ve told the staff it’s winning.”',
  'Madame Pouf: “The sign painter is outside.”',
  'Madame Pouf: “My cousin would have called it by now.”',
];

const score = [0, 0, 0]; // right calls, false wins, missed wins

// Shows one screen: round, batch, fix, card, menu or course.
const OURS = ['round', 'batch', 'fix', 'card'];
let current = 'round', lastOurs = 'round';
function screen(name) {
  current = name; if (OURS.includes(name)) lastOurs = name;
  if (name !== 'round') clearTimeout(timer);
  document.querySelectorAll('[data-on]').forEach(el => { el.hidden = !el.dataset.on.split(' ').includes(name); });
  document.body.classList.toggle('done', name === 'round' && game?.phase === 'done');
  scrollTo(0, 0);
}

// ---------- dealing a round ----------
// The rounds are picked, not random: a plain shuffle often never shows a dud that
// looks like a winner, which is the whole lesson. Only the kind of round is chosen.
// The daily results still come from the same model as the tests.
const passes = z => Math.abs(z) > Z05;
const KINDS = {
  tempter: { real: false, ok: z => z.slice(2, 11).filter(passes).length >= 3 && luck(z[13]) > 0.15 },
  dud:     { real: false, ok: z => !z.some(passes) && luck(z[13]) > 0.2 },
  early:   { real: true,  ok: z => z.slice(1, 5).some(passes) && luck(z[13]) < 0.02 },
  slow:    { real: true,  ok: z => !z.slice(0, 8).some(passes) && luck(z[13]) < 0.04 },
  fooled:  { real: false, ok: z => !z.slice(0, 10).some(passes) && luck(z[13]) < 0.045 },
  short:   { real: true,  ok: z => luck(z[13]) > 0.055 && luck(z[13]) < 0.2 },
};
const random = rng((Math.random() * 2 ** 32) >>> 0), normal = gaussian(random);
const shuffle = list => {
  const out = [...list];
  for (let i = out.length - 1; i > 0; i--) { const j = Math.floor(random() * (i + 1)); [out[i], out[j]] = [out[j], out[i]]; }
  return out;
};
let kinds = [], questions = [], round = 0;

// One game: a dud that tempts you, then three of four others. The plain dud is now and
// then swapped for one that still fools you on the last day, as about 1 in 20 do.
function newGame() {
  score.fill(0); round = 0;
  kinds = ['tempter', ...shuffle(['early', 'slow', 'short', random() < 0.25 ? 'fooled' : 'dud']).slice(0, ROUNDS - 1)];
  questions = [TESTS[0], ...shuffle(TESTS.slice(1))];
  game = null; screen('round'); newRound();
}
function deal() {
  const kind = KINDS[kinds.shift()], [question, a, b] = questions.shift();
  for (;;) {
    const drift = kind.real ? (2.5 + 1.1 * random()) * (random() < 0.5 ? -1 : 1) : 0;
    const z = runTest(DAYS, drift, normal);
    if (kind.ok(z) && (!drift || z[13] * drift > 0)) return { question, a, b, drift, z };
  }
}

// ---------- the soufflé ----------
const puff = { h: 14, to: 14, v: 0, lean: 0, lv: 0, dent: 0, dentTo: 0, frame: 0, last: 0 };

function drawPuff() {
  const h = Math.max(4, puff.h), { path, top, cap, side, eyes } = shape(h, puff.lean, puff.dent), x = X + puff.lean;
  $('puffshape').setAttribute('d', path);
  const oval = (id, cx, cy, rx, ry) => { const el = $(id); el.setAttribute('cx', cx); el.setAttribute('cy', cy); el.setAttribute('rx', rx); el.setAttribute('ry', ry); };
  oval('crust', x, top - 2, side + 8, cap * 0.85 + 5);
  oval('shine', x - W * 0.5, top + cap * 0.35, 15, 3 + cap * 0.14);
  $('shade').setAttribute('x', x + W * 0.62);
  const squash = Math.max(-0.22, Math.min(0.22, puff.v / 900));
  $('face').setAttribute('transform', `translate(${x} ${eyes}) scale(${1 - squash} ${1 + squash})`);
}
function settle(now) {
  const dt = Math.min(0.032, (now - puff.last) / 1000 || 0.016); puff.last = now;
  puff.v += ((puff.to - puff.h) * 130 - puff.v * 9) * dt; puff.h += puff.v * dt;
  puff.lv += (-puff.lean * 170 - puff.lv * 6) * dt; puff.lean += puff.lv * dt;
  puff.dent += (puff.dentTo - puff.dent) * Math.min(1, dt * 7);
  drawPuff();
  const still = Math.abs(puff.to - puff.h) + Math.abs(puff.v) / 20 + Math.abs(puff.lean) + Math.abs(puff.lv) / 20 + Math.abs(puff.dentTo - puff.dent) < 0.2;
  puff.frame = still ? 0 : requestAnimationFrame(settle);
}
function movePuff(to, { kick = 0, shove = 0, dent = 0 } = {}) {
  puff.to = to; puff.dentTo = dent;
  if (calm.matches) { Object.assign(puff, { h: to, v: 0, lean: 0, lv: 0, dent }); drawPuff(); return; }
  puff.v += kick; puff.lv += shove;
  if (!puff.frame) { puff.last = performance.now(); puff.frame = requestAnimationFrame(settle); }
}
const mood = name => $('puff').setAttribute('data-mood', name);

// Height is honest: it rises with the days and sinks with the exact chance that a
// dud would have fooled you by now, given the days you looked.
function height() {
  const rise = 14 + 92 * (1 - Math.exp(-game.day / 3.5));
  return Math.max(10, rise * (1 - 5 * falseWinChance(game.looks)));
}
const dentNow = () => Math.min(11, game.looks.length * 2.2);

// ---------- the round ----------
let game, timer, later = [], paused = calm.matches, guardUntil = 0;
const after = (ms, fn) => later.push(setTimeout(fn, calm.matches ? Math.min(ms, 300) : ms));
const say = text => { $('say').textContent = text; };

// Never round a reading across the 5% bar.
const pct = p => p < 0.001 ? '0.1%' : p < 0.1 ? (Math.floor(p * 1000) / 10).toFixed(1) + '%' : Math.round(p * 100) + '%';
const leader = z => z > 0 ? game.a : game.b;
const leadOn = day => Math.max(1, Math.round(Math.abs(game.z[day - 1]) * DAY_NOISE / Math.sqrt(day)));
const lower = name => /^(The|No) /.test(name) ? name[0].toLowerCase() + name.slice(1) : name[0] === '“' ? name : name.toLowerCase();

function buttons(one, two) {
  $('one').textContent = one[0]; $('one').onclick = guarded(one[1]);
  $('two').hidden = !two; $('keys').classList.toggle('solo', !two);
  if (two) { $('two').textContent = two[0]; $('two').onclick = guarded(two[1]); }
}
const guarded = fn => () => { if (performance.now() > guardUntil) fn(); };
const guard = ms => { guardUntil = performance.now() + ms; };
const needle = z => { $('needle').style.transform = `rotate(${-90 + 180 * Math.min(1, Math.abs(z) / 3.5)}deg)`; };

function clockFace() {
  $('dayword').textContent = game.day ? `Day ${game.day} of ${DAYS}` : `${DAYS} days`;
  $('pips').innerHTML = Array.from({ length: DAYS }, (_, i) => {
    const x = 40 + (i % 7) * 23, y = 54 + (i > 6) * 21, day = i + 1;
    if (game.looks.includes(day)) return `<circle cx="${x}" cy="${y}" r="8" fill="#fffaf3"/><circle cx="${x}" cy="${y}" r="3.6" fill="#3a0d2b"/>`;
    return `<circle cx="${x}" cy="${y}" r="5.5" fill="${day <= game.day ? '#ffd45e' : '#7d0c32'}"/>`;
  }).join('');
}
function clockButton() {
  $('clock').hidden = current !== 'round' || !['baking', 'open', 'intro'].includes(game.phase);
  $('tomenu').disabled = game.phase === 'serving'; // the reveal is only a second away
  $('clock').textContent = paused ? 'Run clock' : 'Pause';
}

function newRound() {
  later.forEach(clearTimeout); later = []; clearTimeout(timer);
  round++;
  game = { ...deal(), day: 0, looks: [], phase: 'intro', fast: false };
  document.body.classList.remove('done');
  $('scene').classList.remove('open', 'chill'); $('oven').setAttribute('viewBox', '0 0 360 376');
  $('result').hidden = true; $('play').hidden = false;
  $('question').textContent = game.question;
  $('which').textContent = `Test ${round} of ${ROUNDS}. Which sells more in 14 days?`;
  $('number').textContent = '?';
  $('line').textContent = 'One may truly sell more. Or there may be no difference at all.';
  $('note').textContent = 'Results pile up behind the door, day by day.';
  buttons(['Start baking', start]);
  mood('sleep'); movePuff(14); needle(0); clockFace(); clockButton();
}
function start() {
  guard(350); game.phase = 'baking'; nextDay(); shutText(); bakeButtons();
  say(paused ? 'Baking. Day 1 of 14. The clock is paused, so you turn the days.' : 'Baking. Day 1 of 14. The days pass by themselves. Pause is at the top.');
}
function bakeButtons() {
  buttons(['Peek', peek], paused ? ['Bake one more day', () => { nextDay(); if (game.phase === 'baking') say(`Day ${game.day}.`); }] : ['Wait for the ding', wait]);
}
function shutText() {
  $('number').textContent = '?';
  $('line').textContent = NAGS[Math.min(NAGS.length - 1, Math.floor(game.day / 3))];
  $('note').textContent = 'Door shut. No reading.';
}
function schedule() {
  clearTimeout(timer);
  if (game.phase === 'baking' && !paused) timer = setTimeout(nextDay, game.fast ? FAST_MS : DAY_MS);
}
function nextDay() {
  if (game.phase !== 'baking') return;
  game.day++; clockFace();
  if (game.day >= DAYS) return ding();
  movePuff(height(), { kick: 26, dent: dentNow() }); shutText(); schedule();
}
function wait() { game.fast = true; say('Waiting for the timer.'); schedule(); }

function showReading() {
  const z = game.z[game.day - 1], p = luck(z);
  needle(z); $('number').textContent = pct(p);
  $('line').textContent = `chance this is luck. ${leader(z)} is ahead by ${leadOn(game.day)}%.`;
  $('note').textContent = p < 0.05 ? 'Under 5%. That’s the usual bar for a winner!' : 'The usual bar for a winner is under 5%.';
  return `Chance this is luck: ${pct(p)}. ${leader(z)} is ahead by ${leadOn(game.day)} percent. ${$('note').textContent}`;
}
function openDoor() {
  $('scene').classList.remove('chill'); void $('scene').offsetWidth; $('scene').classList.add('open', 'chill');
}
function peek() {
  clearTimeout(timer); game.phase = 'open'; game.fast = false;
  const repeat = game.looks.includes(game.day);
  if (!repeat) game.looks.push(game.day);
  const n = game.looks.length;
  const line = repeat ? 'Same day. Same answer. Brr.' : PEEK_LINES[Math.min(n, PEEK_LINES.length) - 1];
  openDoor(); clockFace(); clockButton(); $('bubble').textContent = line;
  mood('shock');
  movePuff(height(), { kick: -330 - 25 * n, shove: n % 2 ? 260 : -260, dent: dentNow() });
  after(750, () => { if (game.phase === 'open') mood(n < 2 ? 'calm' : n < 5 ? 'miffed' : 'cross'); });
  const heard = showReading();
  buttons(['Shut the door', shut], [`Call it: ${lower(leader(game.z[game.day - 1]))} wins`, () => call(true)]);
  say(`Door open, day ${game.day}. The soufflé sinks. “${line}” ${heard}`);
}
function shut() {
  game.phase = 'baking'; $('scene').classList.remove('open', 'chill');
  needle(0); shutText(); bakeButtons(); clockButton(); after(200, () => { if (game.phase === 'baking') mood('sleep'); });
  say('Door shut. Baking on.'); schedule();
}
function ding() {
  clearTimeout(timer); game.phase = 'end'; guard(700);
  game.peeks = game.looks.length; game.looks.push(DAYS);
  openDoor(); clockFace(); clockButton();
  $('bubble').textContent = game.peeks > 4 ? 'Ding. What’s left of me is ready.' : game.peeks ? 'Ding! A bit drafty, but done.' : 'Ding! Untouched. Look at me.';
  mood(game.peeks > 4 ? 'cross' : game.peeks > 1 ? 'miffed' : 'proud');
  movePuff(height(), { kick: game.peeks ? 60 : 260, shove: 90, dent: dentNow() });
  const heard = showReading();
  buttons(['No winner', () => call(false)], [`Call it: ${lower(leader(game.z[13]))} wins`, () => call(true)]);
  say(`Ding. Day 14, time’s up. ${heard}`);
}

// ---------- the truth ----------
function call(winner) {
  game.phase = 'serving'; game.called = winner; game.peeks ??= game.looks.length;
  clockButton(); $('keys').style.visibility = 'hidden';
  $('number').textContent = '…'; $('line').textContent = 'Taking it to the table.'; $('note').textContent = 'Nobody breathe.';
  $('bubble').textContent = winner ? 'My big moment.' : 'Oh. Right. Fine.';
  mood(winner ? 'proud' : 'miffed'); movePuff(winner ? 100 : 46, { kick: 120 });
  after(500, () => movePuff(puff.to, { shove: 300 })); after(900, () => movePuff(puff.to, { shove: -300 }));
  after(1500, reveal);
}
function reveal() {
  const { z, day, drift, called } = game, now = z[day - 1], end = luck(z[13]);
  const real = drift !== 0, best = drift > 0 ? game.a : game.b, truth = Math.round(Math.abs(drift) * DAY_NOISE / Math.sqrt(DAYS));
  let kind, title, story;
  if (called && !real) {
    kind = 1; title = 'False win';
    story = `There was no difference. Both sell the same. That ${leadOn(day)}% lead was pure luck.` +
      (luck(now) >= 0.05 ? ` The reading was ${pct(luck(now))}, over the 5% bar, and you called it anyway.`
        : day === DAYS ? ' You waited, and it still fooled you. That happens about 1 time in 20.'
        : end > 0.05 ? ` By day 14 the reading was back up to ${pct(end)}.` : ' It would have fooled you on day 14 too. Luck does that about 1 time in 20.');
  } else if (called && now * drift < 0) {
    kind = 1; title = 'Wrong winner'; story = `There was a real difference, but ${lower(best)} is the one that sells more, by ${truth}%.`;
  } else if (called) {
    kind = 0; title = 'Right call'; story = `${best} really does sell more, by ${truth}%.` +
      (luck(now) >= 0.05 ? ` The reading was ${pct(luck(now))}, over the 5% bar, so that was a hunch. A good one.` : day < DAYS && leadOn(day) > truth * 1.15 ? ` But the lead you called looked like ${leadOn(day)}%. Early winners tend to look bigger than they are.` : '');
  } else if (real) {
    kind = 2; title = 'Missed win'; story = `${best} really does sell more, by ${truth}%. ` +
      (end < 0.05 ? `The reading said ${pct(end)}, under the bar, and you let it go.` : `The reading ended at ${pct(end)}, just over the bar. Some real winners slip by.`);
  } else {
    kind = 0; title = 'Right call'; story = 'No difference, and you said so. Nobody throws a party for these, but you just saved the bakery a pointless makeover.';
  }
  score[kind]++;
  const looks = game.looks.length, odds = Math.round(100 * falseWinChance(game.looks));
  $('cost').textContent = game.peeks === 0 ? 'You looked once, at the end. That keeps false wins at 5%.'
    : looks === 1 ? 'One look carries a 5% chance of a false win. Every extra look adds to it.'
    : `You looked ${looks} times. With no real difference, looking on those days would still show you a “winner” ${odds}% of the time, not 5%.`;
  $('verdict').textContent = title; $('story').textContent = story;
  score.forEach((n, i) => { $('t' + i).textContent = n; });
  $('again').textContent = round < ROUNDS ? 'Bake another' : 'Now bake 1,000';
  $('skip').hidden = round >= ROUNDS;

  game.phase = 'done'; $('keys').style.visibility = ''; clockButton(); document.body.classList.toggle('done', current === 'round');
  $('oven').setAttribute('viewBox', '30 100 300 226');
  $('play').hidden = true; $('result').hidden = false;
  if (real) { mood(called ? 'proud' : 'cross'); movePuff(104, { kick: 420, shove: 120 }); }
  else if (called) { mood('shock'); movePuff(8, { kick: -260, shove: 200, dent: 6 }); after(650, () => mood('flop')); }
  else { mood('calm'); movePuff(24, { kick: -60 }); }
  drawChart(); scrollTo(0, 0); $('verdict').focus({ preventScroll: true });
}

function drawChart() {
  if (!game || game.phase !== 'done') return;
  const svg = $('chart'), W = Math.max(240, svg.clientWidth), H = 170, left = 34, right = 16, topY = 8, base = 142;
  const max = Math.max(3, ...game.z.map(Math.abs)) + 0.25;
  const x = day => left + (W - left - right) * (day - 1) / (DAYS - 1), y = z => base - (base - topY) * Math.abs(z) / max;
  const line = (from, to) => game.z.slice(from - 1, to).map((z, i) => `${i ? 'L' : 'M'}${x(from + i).toFixed(1)} ${y(z).toFixed(1)}`).join('');
  const low = part => Math.min(...part.map(Math.abs)), roomLeft = low(game.z.slice(0, 5)) > low(game.z.slice(9));
  const { day } = game, bar = y(Z05), end = luck(game.z[13]);
  const eyes = game.looks.map(d => `<circle cx="${x(d)}" cy="${y(game.z[d - 1])}" r="7" fill="#fffaf3" stroke="var(--counter)" stroke-width="2"/><circle cx="${x(d)}" cy="${y(game.z[d - 1])}" r="3" fill="#3a0d2b"/>`).join('');
  svg.innerHTML =
    `<rect x="${left}" y="${topY}" width="${W - left - right}" height="${bar - topY}" fill="var(--lift)"/>` +
    `<path d="M${left} ${bar}H${W - right}" stroke="#ffd45e" stroke-width="2" stroke-dasharray="2 5" stroke-linecap="round"/>` +
    `<path d="M${left} ${base}H${W - right}" stroke="#e9b9c4" stroke-opacity=".4"/>` +
    `<text x="${left - 6}" y="${bar + 4}" text-anchor="end">5%</text>` +
    `<text x="${left + 8}" y="${topY + 17}">Looks like a winner</text><text x="${roomLeft ? left + 8 : W - right - 8}" y="${base - 8}"${roomLeft ? '' : ' text-anchor="end"'}>Could be luck</text>` +
    `<text x="${left}" y="${H - 8}">Day 1</text><text x="${W - right}" y="${H - 8}" text-anchor="end">Day 14: ${pct(end)}</text>` +
    `<path d="${line(1, day)}" fill="none" stroke="#fffaf3" stroke-width="2.5" stroke-linejoin="round"/>` +
    (day < DAYS ? `<path d="${line(day, DAYS)}" fill="none" stroke="#ff8fae" stroke-width="2.5" stroke-dasharray="6 5" stroke-linejoin="round"/>` : '') + eyes;
  svg.setAttribute('aria-label', `Chance this is luck, day by day: ${game.z.map((z, i) => `day ${i + 1}, ${pct(luck(z))}`).join('; ')}. You looked on day ${game.looks.join(', ')}.` );
}

// ---------- start ----------
$('clock').onclick = () => {
  paused = !paused; clockButton();
  if (game.phase === 'baking') { game.fast = false; bakeButtons(); schedule(); }
  say(paused ? 'Clock paused. You turn the days.' : 'Clock running.');
};
const kit = { screen, say, score, calm, finish, go };
setUp(kit);
const bigBake = () => { clearTimeout(timer); openBatch(kit); };
$('again').onclick = () => {
  if (round >= ROUNDS) return bigBake();
  newRound(); $('one').focus({ preventScroll: true }); scrollTo(0, 0); say(`Test ${round} of ${ROUNDS}. ${game.question}`);
};
$('skip').onclick = bigBake;
$('replay').onclick = () => { newGame(); $('one').focus({ preventScroll: true }); say(`Test 1 of ${ROUNDS}. ${game.question}`); };
const rad = Math.PI * (1 - Z05 / 3.5);
$('zone').setAttribute('d', `M276 74L${276 + 54 * Math.cos(rad)} ${74 - 54 * Math.sin(rad)}A54 54 0 0 1 330 74z`);
const chartSize = new ResizeObserver(drawChart); chartSize.observe($('chart'));

// ---------- finding your way: #menu, #sample-size and so on ----------
let fresh = true; // start the main game over, rather than picking up where it was
function go(id, restart = false) {
  fresh = restart;
  if (location.hash.slice(1) === id) route(); else location.hash = id;
}
function route() {
  const id = location.hash.slice(1);
  if (id === 'menu') openMenu();
  else if (isLesson(id)) openLesson(id);
  else if (fresh || !game) newGame();
  else { screen(lastOurs); clockButton(); schedule(); }
  fresh = false;
}
$('tomenu').onclick = $('more').onclick = () => go('menu');
addEventListener('hashchange', route);
route();
