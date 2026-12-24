// The big bake, the glass door and the takeaway card.
import { Z05, luck } from './stats.js';
import { portrait } from './souffle.js';

const $ = id => document.getElementById(id);
const COUNT = 1000, COLS = 50, ROWS = COUNT / COLS, DAYS = 14;
const BAKE_MS = 2400, SORT_MS = 800;
const plural = (n, one, many) => `${n.toLocaleString('en-US')} ${n === 1 ? one : many}`;
const pct = p => (100 * p).toFixed(p < 0.1 ? 1 : 0) + '%';

let kit, worker, batch, view = 'batch', wanted = 0, frame = 0, settleTimer;

export function openBatch(tools) {
  kit = tools; view = 'batch'; title('1,000 tests, all duds', 'Not one has a real difference.'); kit.screen('batch');
  $('batchtitle').focus({ preventScroll: true });
  batch ? show() : bake();
}

const title = (main, sub) => { $('batchtitle').textContent = main; $('batchsub').textContent = sub; };

function oven() {
  if (worker) return worker;
  worker = new Worker(new URL('./bake-worker.js', import.meta.url), { type: 'module' });
  worker.onmessage = ({ data }) => { if (data.id === wanted) { batch = data; show(); } };
  worker.onerror = () => { $('batchline').textContent = 'The oven didn’t light. Reload the page to try again.'; };
  return worker;
}
function bake() {
  oven().postMessage({ id: ++wanted, looks: Number($('looks').value), seed: (Math.random() * 2 ** 32) >>> 0 });
}

// ---------- the trays ----------
function show() {
  const { duds, looks, longRun } = batch, times = plural(looks, 'time', 'times');
  const trays = [
    { calls: duds.peeker, name: view === 'fix' ? `Old door, looks ${times}` : `Looks ${times}, stops at a winner`, h: Math.max(28, 100 * (1 - 3.2 * (longRun - 0.05))), mood: looks > 4 ? 'cross' : looks > 1 ? 'miffed' : 'proud' },
    view === 'fix' ? { calls: duds.glass, name: `Glass door, looks ${times}`, h: 100, mood: 'proud' }
      : { calls: duds.patient, name: 'Looks once, at the end', h: 100, mood: 'proud' },
  ].map((tray, i) => {
    const el = $('tray' + i), fooled = tray.calls.filter(Boolean).length;
    portrait(el.querySelector('svg'), tray.h, tray.mood);
    el.querySelector('p').textContent = tray.name;
    el.querySelector('canvas').setAttribute('aria-label', `${tray.name}: ${fooled} false wins out of 1,000.`);
    // Where each soufflé ends up once the false wins are gathered on the left.
    const slot = new Uint16Array(COUNT); let next = 0;
    for (const want of [true, false]) tray.calls.forEach((c, k) => { if (!!c === want) slot[k] = next++; });
    return { ...tray, el, fooled, slot, ctx: sizeUp(el.querySelector('canvas')) };
  });
  $(view === 'fix' ? 'fixline' : 'batchline').textContent = 'Baking 1,000 tests…';
  if (view === 'fix') { drawBars(); costs(); }
  cancelAnimationFrame(frame);
  if (kit.calm.matches) { trays.forEach(t => paint(t, 1, 1)); words(trays); return; }
  let told = false;
  const began = performance.now();
  const step = now => {
    const t = now - began, heat = Math.min(1, t / BAKE_MS), sort = Math.max(0, Math.min(1, (t - BAKE_MS - 250) / SORT_MS));
    trays.forEach(tray => paint(tray, heat, sort < 0.5 ? 4 * sort ** 3 : 1 - (2 - 2 * sort) ** 3 / 2));
    if (heat === 1 && !told) { told = true; words(trays); }
    if (sort < 1) frame = requestAnimationFrame(step);
  };
  frame = requestAnimationFrame(step);
}
function sizeUp(canvas) {
  const scale = Math.min(3, devicePixelRatio || 1), width = canvas.clientWidth || 340;
  canvas.width = Math.round(width * scale); canvas.height = Math.round(width * 14.5 / 50 * scale);
  return canvas.getContext('2d');
}
function paint({ calls, slot, ctx, el }, heat, sorted) {
  const { width, height } = ctx.canvas, dx = (width * 0.985) / COLS, dy = (height * 0.96) / ROWS, r = Math.min(dx, dy) * 0.38;
  const left = (width - dx * COLS) / 2, top = (height - dy * ROWS) / 2, look = heat * batch.looks;
  ctx.clearRect(0, 0, width, height);
  let fooled = 0;
  const bad = new Path2D(), good = new Path2D();
  for (let i = 0; i < COUNT; i++) {
    const wrong = calls[i] && calls[i] <= look + 1e-9;
    const x0 = i % COLS, y0 = Math.floor(i / COLS), x1 = Math.floor(slot[i] / ROWS), y1 = slot[i] % ROWS;
    const x = left + dx * (x0 + (x1 - x0) * sorted + 0.5), y = top + dy * (y0 + (y1 - y0) * sorted + 0.5);
    const path = wrong ? bad : good, size = wrong ? r * 1.2 : r;
    path.moveTo(x + size, y); path.arc(x, y, size, 0, 7);
    if (wrong) fooled++;
  }
  ctx.fillStyle = `hsl(41 ${55 + 40 * heat}% ${88 - 18 * heat}%)`; ctx.fill(good);
  ctx.fillStyle = '#bd1b50'; ctx.fill(bad);
  const b = el.querySelector('b');
  if (b.dataset.n !== String(fooled) + heat) { b.innerHTML = `${fooled}<span>${fooled === 1 ? 'false win' : 'false wins'}</span>`; b.dataset.n = String(fooled) + heat; }
}

function words([peeker, other]) {
  const { looks, longRun, swell } = batch, ratio = peeker.fooled / Math.max(1, other.fooled);
  if (view === 'fix') $('fixline').textContent = looks === 1 ? 'With one look there is nothing to fix. Give the peeker more looks.'
    : `Same peeking, same duds. The glass door cuts false wins from ${peeker.fooled} to ${other.fooled}. In the long run it holds at 5%, however often you look.`;
  else $('batchline').textContent = looks === 1
    ? 'One look each, so both bakers get the same result: about 5% false wins. Drag the slider to let one of them peek.'
    : `Same 1,000 tests. Peeking alone made ${ratio >= 1.95 ? `about ${Math.round(ratio)} times` : `${ratio.toFixed(1)} times`} as many false wins. In the long run, ${looks} looks means ${pct(longRun)} false wins. One look means 5%.`;
  kit.say(`Baked. ${peeker.name}: ${peeker.fooled} false wins. ${other.name}: ${other.fooled} false wins.`);
  // The card quotes a bake with real peeking in it, never the one-look case.
  if (looks > 1) card = { looks, longRun, swell };
}

// ---------- the glass door ----------
function drawBars() {
  if (!batch || view !== 'fix') return;
  const svg = $('bars'), Wd = Math.max(240, svg.clientWidth), H = 170, left = 8, right = 8, topY = 6, base = 142, max = 5;
  const { bars, looks } = batch, day = k => DAYS * (k + 1) / looks;
  const x = d => left + (Wd - left - right) * d / DAYS, y = z => base - (base - topY) * Math.min(max, z) / max;
  // Before the first look there is nothing to call, so the line starts there.
  const line = bars.map((b, k) => `${k ? 'L' : 'M'}${x(day(k)).toFixed(1)} ${y(b).toFixed(1)}`).join('');
  const dots = looks <= 20 ? bars.map((b, k) => (b > max ? '' : `<circle cx="${x(day(k))}" cy="${y(b)}" r="4" fill="#ffd45e"/>`)).join('') : '';
  const old = y(Z05), last = luck(bars[looks - 1]);
  svg.innerHTML =
    `<path d="${line}L${x(DAYS)} ${topY}L${x(day(0))} ${topY}Z" fill="var(--lift)"/>` +
    `<path d="M${left} ${old}H${Wd - right}" stroke="#ff8fae" stroke-width="2" stroke-dasharray="2 5" stroke-linecap="round"/>` +
    `<path d="${line}" fill="none" stroke="#ffd45e" stroke-width="2.5" stroke-linejoin="round"/>${dots}` +
    `<path d="M${left} ${base}H${Wd - right}" stroke="#e9b9c4" stroke-opacity=".4"/>` +
    `<text x="${Wd - right - 8}" y="${topY + 18}" text-anchor="end">Clear enough to call</text>` +
    `<text x="${left}" y="${old + 18}">Old door: the 5% bar, every day</text>` +
    `<text x="${left}" y="${H - 8}">Start</text><text x="${Wd - right}" y="${H - 8}" text-anchor="end">Day 14: under ${pct(last)}</text>`;
  const mid = Math.floor((looks - 1) / 2);
  svg.setAttribute('aria-label', `The old door calls a winner under 5% on any day. The glass door needs under ${tiny(luck(bars[mid]))} by day ${Math.round(day(mid))}, easing to under ${pct(last)} on day 14.`);
}
const tiny = p => (p < 0.0001 ? '0.01%' : (100 * p).toFixed(2) + '%');

function costs() {
  const { real, looks } = batch, on = b => DAYS * b.look / looks;
  const rows = [['Old door', real.peeker, ''], ['Glass door', real.glass, 'glassrow'], ['One look at the end', real.patient, '']];
  $('costrows').innerHTML = rows.map(([name, b, cls]) =>
    `<tr class="${cls}"><th scope="row">${name}</th><td><span class="day"><i class="bar" style="width:${(66 * on(b) / DAYS).toFixed(1)}%"></i>Day ${on(b).toFixed(on(b) > 13.95 ? 0 : 1)}</span></td><td>${b.found}</td></tr>`).join('');
  const later = on(real.glass) - on(real.peeker), sooner = DAYS - on(real.glass);
  $('costline').textContent = looks === 1 ? 'With one look, nothing. Give the peeker more looks to see the price.'
    : `Patience. Here are 1,000 tests that do have a real difference. Behind glass, a real winner gets called about ${plural(Math.round(later), 'day', 'days')} later than with the old door. That’s still about ${plural(Math.round(sooner), 'day', 'days')} before the timer.`;
}

// ---------- the card ----------
let card = null;
function openCard() {
  const { looks, longRun, swell } = card, [right, wrong, missed] = kit.score;
  portrait($('cardpuff'), 100, 'proud');
  $('c1').textContent = Math.round(100 * longRun) + '%';
  $('d1').textContent = `How often a test with no real difference shows you a “winner” if you check ${looks} times. Check once and it’s 5%.`;
  $('c2').textContent = swell.toFixed(1) + '×';
  $('d2').textContent = 'How big early winners look, next to their real size. Calling them early catches them on a lucky day.';
  $('cscore').textContent = right + wrong + missed ? `My bakes: ${[plural(right, 'right call', 'right calls'), plural(wrong, 'false win', 'false wins'), plural(missed, 'missed win', 'missed wins')].map(s => s.replaceAll(' ', '\u00a0')).join(', ')}` : 'Play it yourself:';
  kit.finish(''); cancelAnimationFrame(frame); kit.screen('card'); $('cardtitle').focus({ preventScroll: true });
}

const label = () => { const n = Number($('looks').value); $('looksout').textContent = n; $('times').textContent = n === 1 ? 'time' : 'times'; $('looks').setAttribute('aria-valuetext', plural(n, 'look', 'looks')); };
$('looks').oninput = () => { label(); clearTimeout(settleTimer); settleTimer = setTimeout(bake, 300); };
$('rebake').onclick = $('refix').onclick = () => { bake(); scrollTo({ top: 0, behavior: kit.calm.matches ? 'auto' : 'smooth' }); };
$('tofix').onclick = () => { if (!batch) return; view = 'fix'; title('The fix: a glass door', 'Same 1,000 duds. Same peeking.'); kit.screen('fix'); $('batchtitle').focus({ preventScroll: true }); show(); };
$('tobatch').onclick = () => openBatch(kit);
$('tocard').onclick = () => { if (!card) card = { looks: 14, longRun: 0.21965, swell: 1.63 }; openCard(); };
label();
const barSize = new ResizeObserver(drawBars); barSize.observe($('bars'));
