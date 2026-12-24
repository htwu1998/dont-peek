// The menu and the four one-minute lessons.
import { Z05, rng, gaussian, driftFor, chanceToFind, luck } from './stats.js';
import { CROWD, WORTH, FINDINGS, CLAIMS, DOTS, IDEAS, MENU, watchAndFlip, compare } from './lessons.js';
import { portrait } from './souffle.js';

const $ = id => document.getElementById(id);
const num = n => n.toLocaleString('en-US');
const shuffle = list => list.map(v => [Math.random(), v]).sort((a, b) => a[0] - b[0]).map(v => v[1]);
const KEY = 'dont-peek-done';

let kit, timers = [], frame = 0;
const wait = (ms, fn) => timers.push(setTimeout(fn, kit.calm.matches ? 0 : ms));
const clear = () => { timers.forEach(clearTimeout); timers = []; cancelAnimationFrame(frame); };

// ---------- progress, kept in this browser only ----------
let done = new Set();
try { done = new Set(JSON.parse(localStorage.getItem(KEY)) || []); } catch { /* private mode: fine without it */ }
export function finish(id) {
  done.add(id);
  try { localStorage.setItem(KEY, JSON.stringify([...done])); } catch { /* same */ }
}

// ---------- screens ----------
export function setUp(tools) { kit = tools; }
export const isLesson = id => id !== '' && MENU.some(m => m.id === id);

export function openMenu() {
  clear(); kit.screen('menu');
  const all = MENU.every(m => done.has(m.id));
  $('dishes').innerHTML = MENU.map((m, i) => `<li><button type="button" data-i="${i}"${done.has(m.id) ? ' class="eaten"' : ''}>
    <strong>${m.name}</strong><span>${done.has(m.id) ? m.learned : `${m.about}. ${m.time}.`}</span>${done.has(m.id) ? '<i role="img" aria-label="Finished"></i>' : ''}</button></li>`).join('');
  $('dishes').querySelectorAll('button').forEach(b => { b.onclick = () => kit.go(MENU[b.dataset.i].id, true); });
  $('menuline').textContent = all ? 'You’ve finished the menu. Screenshot it for the next time someone says “it’s winning, ship it”.'
    : 'Each one teaches a single idea. What you learn stays on the menu.';
  $('menutitle').focus({ preventScroll: true });
}
export function openLesson(id) {
  clear(); kit.screen('course');
  const m = MENU.find(x => x.id === id);
  title(m.name, m.about);
  ({ 'sample-size': tasters, significance: stamps, causation: umbrella, guardrails: burnt })[id]();
  $('coursetitle').focus({ preventScroll: true });
}
const title = (main, sub) => { $('coursetitle').textContent = main; $('coursesub').textContent = sub; };

// Draws one step: some words, maybe an extra block, and buttons. All text is ours.
function step({ head = '', text, extra = '', buttons, cols = Math.min(2, buttons.length), hold = false, quiz = false }) {
  $('step').innerHTML = `${head ? `<h2>${head}</h2>` : ''}<p>${text}</p>${extra}<div class="next" style="grid-template-columns:repeat(${cols},1fr)">${
    buttons.map(([label], i) => `<button type="button" class="${i || quiz ? 'plain' : ''}">${label}</button>`).join('')}</div>`;
  const all = [...$('step').querySelectorAll('.next button')];
  all.forEach((b, i) => { b.onclick = buttons[i][1]; });
  if (!hold) { all[0].focus({ preventScroll: true }); kit.say(`${head ? head + '. ' : ''}${text}`.replace(/<[^>]+>/g, ' ')); }
}
function theEnd(id, score) {
  clear(); finish(id);
  const i = MENU.findIndex(m => m.id === id), next = MENU.slice(i + 1).concat(MENU.slice(0, i)).find(m => !done.has(m.id));
  title(MENU[i].name, 'Lesson learned');
  $('stage').innerHTML = `<article class="card lesson"><svg viewBox="100 112 160 184" aria-hidden="true"></svg><h2>${MENU[i].learned}</h2>${score ? `<p>${score}</p>` : ''}</article>`;
  portrait($('stage').querySelector('svg'), 100, 'proud');
  step({ text: next ? 'It’s on your menu now.' : 'That was the last one. The whole menu is yours.', buttons: next
    ? [[`Next: ${next.name}`, () => kit.go(next.id, true)], ['Menu', () => kit.go('menu')]] : [['See the full menu', () => kit.go('menu')]] });
}
const trayTop = (h, mood, name, big, small) => `<div><svg viewBox="100 112 160 184" aria-hidden="true" data-h="${h}" data-mood-name="${mood}"></svg><p>${name}</p><b>${big}<span>${small}</span></b></div>`;
const face = (h, mood) => { const s = $('stage').querySelector('.tray div svg'); if (s) portrait(s, h, mood); };

// ---------- 1. How many tasters? ----------
function tasters() {
  const normal = gaussian(rng((Math.random() * 2 ** 32) >>> 0)), tries = [];
  let pick = 2;
  $('stage').innerHTML = `<section class="tray">${trayTop(0, '', 'Each dot is one whole test', '?', 'found it')}<canvas role="img" aria-label="Nothing baked yet."></canvas></section>`;
  face(60, 'calm'); paintTray(new Uint8Array(1000), 0, 0);

  const bake = (better, perSide, then) => {
    const drift = driftFor(CROWD.old, better, perSide), found = Uint8Array.from({ length: 1000 }, () => (normal() + drift > Z05 ? 1 : 0));
    const n = found.reduce((a, b) => a + b, 0), chance = chanceToFind(CROWD.old, better, perSide);
    tries.push([perSide, n]);
    $('stage').querySelector('p').textContent = `${num(perSide)} customers a side, ${num(perSide / CROWD.perDay)}\u00a0${perSide === CROWD.perDay ? 'day' : 'days'}`;
    $('stage').querySelector('canvas').setAttribute('aria-label', `${n} of 1,000 tests found the better recipe. ${1000 - n} missed it.`);
    face(24 + 76 * chance, chance > 0.78 ? 'proud' : chance > 0.45 ? 'calm' : 'miffed');
    animateTray(found, () => then(n));
  };
  const log = () => `<ol class="tries" aria-label="Your tries">${tries.slice(-4).map(([c, n]) => `<li><span>${num(c)}</span><i><u style="width:${n / 10}%"></u></i><span>${n}</span></li>`).join('')}</ol><p class="goal">Line: 8 in 10 tests find it</p>`;

  const choose = (head, text) => {
    step({ head, text, hold: !head, extra: `<label class="slide" for="crowd"><output id="crowdout" for="crowd"></output> customers on each side</label>
      <input id="crowd" type="range" min="0" max="${CROWD.steps.length - 1}" value="${pick}"><p class="goal" id="crowddays"></p>${tries.length ? log() : ''}`,
    buttons: [['Bake 1,000 tests', () => {
      step({ text: 'Tasting…', extra: tries.length ? log() : '', buttons: [['Tasting…', () => {}]], hold: true });
      const perSide = CROWD.steps[pick]; bake(CROWD.better, perSide, n => judge(perSide, n));
    }]] });
    const show = () => { pick = Number($('crowd').value); const c = CROWD.steps[pick], d = c / CROWD.perDay; $('crowdout').textContent = num(c); $('crowddays').textContent = `That’s ${d === 1 ? '1 day' : num(d) + ' days'} of customers.`; $('crowd').setAttribute('aria-valuetext', `${num(c)} customers on each side, ${d} days`); };
    $('crowd').oninput = show; show();
  };
  const judge = (perSide, n) => {
    if (perSide < CROWD.enough) return choose('Too few', `The new recipe really is better, and ${num(1000 - n)} of 1,000 tests missed it. A small crowd can’t tell a good recipe from a lucky day.`);
    if (perSide >= CROWD.tooMany) return choose('More than you need', `It works, but it took ${num(perSide / CROWD.perDay)} days. Can you find it 8 times in 10 with fewer?`);
    step({ head: 'That’s the crowd', text: `${n} of 1,000 tests found the better recipe with ${num(perSide)} customers a side. Now a harder one. This time the new recipe sells to <strong>21</strong> in every 100, not 22, so it’s only half as much better. How big a crowd do you need now?`,
      extra: log(), cols: 1, quiz: true, buttons: [['About the same', () => half(1)], ['Twice as big', () => half(2)], ['Four times as big', () => half(4)]] });
  };
  const half = times => {
    step({ text: 'Tasting…', buttons: [['Tasting…', () => {}]], hold: true });
    tries.length = 0;
    bake(CROWD.slightlyBetter, CROWD.enough * times, n => {
      if (times === 4) return step({ head: 'Four times, yes', text: `${n} of 1,000 found it, with ${num(CROWD.enough * 4)} customers a side. Halve the difference and you need four times the crowd. That’s ${CROWD.enough * 4 / CROWD.perDay} days, so it’s worth asking first whether a difference that small matters.`, buttons: [['Got it', () => theEnd('sample-size')]] });
      step({ head: 'Not enough', text: `Only ${n} of 1,000 tests found it with ${num(CROWD.enough * times)} a side. Half the difference is much harder to see. Try a bigger crowd.`, cols: 1, quiz: true,
        buttons: times === 1 ? [['Twice as big', () => half(2)], ['Four times as big', () => half(4)]] : [['Four times as big', () => half(4)]] });
    });
  };
  choose('', 'The old recipe sells to 20 in every 100 customers. The new one sells to <strong>22</strong>. It really is better. How many customers do you need to find that out about 8 times in 10?');
}
const COLS = 50, ROWS = 20;
function paintTray(found, heat, sorted) {
  const canvas = $('stage').querySelector('canvas'); if (!canvas) return;
  const scale = Math.min(3, devicePixelRatio || 1), w = canvas.clientWidth || 340;
  if (canvas.width !== Math.round(w * scale)) { canvas.width = Math.round(w * scale); canvas.height = Math.round(w * 14.5 / 50 * scale); }
  const ctx = canvas.getContext('2d'), { width, height } = canvas, dx = width * 0.985 / COLS, dy = height * 0.96 / ROWS, r = Math.min(dx, dy) * 0.38;
  const left = (width - dx * COLS) / 2, top = (height - dy * ROWS) / 2, yes = new Path2D(), no = new Path2D(), raw = new Path2D();
  const total = found.reduce((a, b) => a + b, 0); let a = 0, b = total;
  ctx.clearRect(0, 0, width, height);
  found.forEach((f, i) => {
    const to = f ? a++ : b++, x0 = i % COLS, y0 = Math.floor(i / COLS), x1 = Math.floor(to / ROWS), y1 = to % ROWS;
    const x = left + dx * (x0 + (x1 - x0) * sorted + 0.5), y = top + dy * (y0 + (y1 - y0) * sorted + 0.5);
    const path = (i * 7919) % 1000 >= heat * 1000 ? raw : f ? yes : no;
    path.moveTo(x + r, y); path.arc(x, y, r, 0, 7);
  });
  ctx.fillStyle = '#efd9b5'; ctx.fill(raw); ctx.fillStyle = '#eba13a'; ctx.fill(yes); ctx.fillStyle = '#bd1b50'; ctx.fill(no);
}
function animateTray(found, then) {
  cancelAnimationFrame(frame);
  const b = $('stage').querySelector('b'), n = found.reduce((x, y) => x + y, 0), end = () => { b.innerHTML = `${n}<span>found it</span>`; then(); };
  if (kit.calm.matches) { paintTray(found, 1, 1); return end(); }
  b.innerHTML = '…<span>found it</span>';
  const began = performance.now();
  const tick = now => {
    const t = now - began, heat = Math.min(1, t / 900), s = Math.max(0, Math.min(1, (t - 1050) / 650));
    paintTray(found, heat, s * s * (3 - 2 * s));
    if (s < 1) frame = requestAnimationFrame(tick); else end();
  };
  frame = requestAnimationFrame(tick);
}

// ---------- 2. The luck stamp ----------
const sign = v => `${v > 0 ? '+' : v < 0 ? '−' : ''}${Math.abs(v) < 1 && v ? Math.abs(v).toFixed(1) : Math.round(Math.abs(v))}%`;
function stamps() {
  const rest = shuffle(FINDINGS.slice(1)), cards = [FINDINGS[0], ...rest];
  if (cards[1].answer === 'wait') cards.push(cards.splice(1, 1)[0]); // let the easy ones land first
  let i = 0, right = 0;
  const show = () => {
    const f = cards[i];
    title('The Luck Stamp', `Result ${i + 1} of ${cards.length}`);
    $('stage').innerHTML = `<section class="finding"><h3>${f.idea}</h3><div><b>${sign(f.change)}</b><span class="stamp${f.stamped ? '' : ' none'}">${f.stamped ? 'Unlikely to be luck' : 'No stamp'}</span></div>
      ${rangeChart(f)}</section>`;
    const text = i ? 'What do you tell the kitchen?' : `You get the stamp when luck alone would rarely do this (under 5%). The bar is the range the true change is likely to be in. The bakery only bothers with changes of <strong>+${WORTH}%</strong> or more.`;
    step({ text, hold: i === 0, cols: 3, quiz: true, buttons: [['Use it', () => answer('ship')], ['Keep testing', () => answer('wait')], ['Drop it', () => answer('drop')]] });
    if (i) kit.say(`Result ${i + 1}. ${f.idea}. ${describe(f)} ${text}`);
  };
  const answer = a => {
    const f = cards[i], ok = a === f.answer; right += ok; i++;
    const best = { ship: 'Use it', wait: 'Keep testing', drop: 'Drop it' }[f.answer];
    step({ head: ok ? 'Good call' : `Better: ${best.toLowerCase()}`, text: f.why, buttons: [i < cards.length ? ['Next result', show] : ['Finish', () => theEnd('significance', `You got ${right} of ${cards.length}.`)]] });
  };
  show();
}
const describe = f => `Sales changed by ${sign(f.change)}. ${f.stamped ? 'Stamped: unlikely to be luck.' : 'No stamp.'} The range runs from ${sign(f.low)} to ${sign(f.high)}.`;
function rangeChart(f) {
  const x = v => 170 + (v - 3) * 10.2, zero = x(0), worth = x(WORTH), a = x(f.low), b = Math.max(x(f.high), a + 7);
  return `<svg viewBox="0 8 340 110" role="img" aria-label="${describe(f)}">
    <rect x="${worth}" y="32" width="${334 - worth}" height="48" fill="#ffe9a8"/>
    <path d="M${zero} 32V80" stroke="#3a0d2b" stroke-width="2"/><path d="M${worth} 32V80" stroke="#b97a10" stroke-width="2" stroke-dasharray="3 4"/>
    <text x="${zero - 6}" y="96" text-anchor="end">no change</text><text x="${worth + 2}" y="96">worth it</text>
    <path d="M${a} 56H${b}" stroke="#bd1b50" stroke-width="14" stroke-linecap="${b - a < 12 ? 'butt' : 'round'}"/>
    ${b - a > 20 ? `<circle cx="${x(f.change)}" cy="56" r="4.5" fill="#fffaf3"/>` : ''}
    <text x="${Math.max(2, a - 10)}" y="26" ${a < 60 ? '' : 'text-anchor="end"'}>${sign(f.low)}</text><text x="${Math.min(338, b + 10)}" y="26" ${b > 290 ? 'text-anchor="end"' : ''}>${sign(f.high)}</text>
    <text x="2" y="114">Sells less</text><text x="338" y="114" text-anchor="end">Sells more</text></svg>`;
}

// ---------- 3. Blame the umbrella ----------
function umbrella() {
  let i = 0, right = 0;
  const show = () => {
    const c = CLAIMS[i], dots = watchAndFlip(c), saw = compare(dots, 'noticed', 'seen');
    title('Blame the Umbrella', `Claim ${i + 1} of ${CLAIMS.length}`);
    $('stage').innerHTML = `<section class="tray plot"><div><p>What we noticed</p><b>${gapText(saw.gap)}<span>gap in sales</span></b></div>
      <svg viewBox="0 0 340 204" role="img"><path d="M10 176H330" stroke="#3a0d2b" stroke-opacity=".3"/><g class="dots">${dots.map((d, k) => `<circle r="4.2"/>`).join('')}</g>
      <g class="avg"><path/><path/></g><text x="92" y="196" text-anchor="middle">${c.sides[0]}</text><text x="248" y="196" text-anchor="middle">${c.sides[1]}</text></svg>
      <p class="key"><i></i>${c.hidden}<i class="b"></i>${c.plain}</p></section>`;
    place(c, dots, 'noticed', 'seen', saw);
    step({ text: `“${c.seen}”</p><p>${c.ask}`, hold: i === 0, quiz: true, buttons: [['Yes, it will', () => flip(true)], ['No, it won’t', () => flip(false)]] });
    const flip = guess => {
      const test = compare(dots, 'flipped', 'tested'), ok = guess === c.works; right += ok;
      step({ text: 'Let’s flip a coin and see…', buttons: [['Flipping…', () => {}]], hold: true });
      $('stage').querySelector('.plot').classList.add('tell');
      wait(1300, () => {
        place(c, dots, 'flipped', 'tested', test);
        $('stage').querySelector('.tray p').textContent = 'What the coin flip showed';
        $('stage').querySelector('b').innerHTML = `${gapText(test.gap)}<span>gap in sales</span>`;
      });
      wait(2500, () => {
        const what = c.works ? `The gap shrinks from ${Math.round(saw.gap)} to ${Math.round(test.gap)}, but it stays.` : `The gap goes from ${Math.round(saw.gap)} to ${gapText(test.gap)}, which luck alone does all the time.`;
        i++;
        step({ head: ok ? 'You called it' : c.works ? 'It does, actually' : 'It doesn’t', text: `A coin now picks the side for each ${c.unit}, so the blue dots land evenly on both. ${what}</p><p>${c.truth}`,
          buttons: [i < CLAIMS.length ? ['Next claim', show] : ['Finish', () => theEnd('causation', `You got ${right} of ${CLAIMS.length}. A coin flip is all an A/B test is.`)]] });
      });
    };
  };
  show();
}
const gapText = g => { const r = Math.round(g); return r > 0 ? `+${r}` : r < 0 ? `−${-r}` : '0'; };
function place(c, dots, side, value, { off, on }) {
  const y = v => 172 - (v - 20) * 1.55, svg = $('stage').querySelector('.plot svg');
  svg.querySelectorAll('.dots circle').forEach((el, k) => {
    const d = dots[k], x = (d[side] ? 248 : 92) + (((k * 0.618034) % 1) - 0.5) * 112;
    el.style.transform = `translate(${x.toFixed(1)}px,${Math.max(6, Math.min(172, y(d[value]))).toFixed(1)}px)`; el.setAttribute('class', d.hidden ? 'h' : '');
  });
  [[92, off], [248, on]].forEach(([x, v], k) => { const p = svg.querySelectorAll('.avg path')[k]; p.setAttribute('d', `M${x - 66} 0h132`); p.style.transform = `translateY(${y(v).toFixed(1)}px)`; });
  svg.setAttribute('aria-label', `${DOTS} ${c.unit}s in two groups. ${c.sides[0]}: average sales ${Math.round(off)}. ${c.sides[1]}: average sales ${Math.round(on)}.`);
}

// ---------- 4. Burnt bottoms ----------
function burnt() {
  let i = 0, right = 0;
  const show = () => {
    const d = IDEAS[i];
    title('Burnt Bottoms', `Idea ${i + 1} of ${IDEAS.length}`);
    $('stage').innerHTML = `<section class="tray dials"><div><svg viewBox="100 112 160 184" aria-hidden="true"></svg><p>${d.idea}</p></div><svg viewBox="0 0 340 158" role="img" aria-label="Two dials, both waiting.">${dial(88, d.goal, false)}${dial(252, 'Pick a guardrail', true)}</svg></section>`;
    face(72, 'calm');
    step({ text: `The goal: ${d.aim}. ${i ? 'What could this idea break?' : 'Before you bake, choose one thing to keep an eye on. That’s a guardrail. What could this idea break?'}`, hold: i === 0, cols: 1, quiz: true, buttons: d.guards.map(g => [g.name, () => bake(g)]) });
  };
  const bake = g => {
    const d = IDEAS[i], svg = $('stage').querySelector('.dials > svg'), [goal, rail] = svg.querySelectorAll('.d'), t = d.guard;
    const reach = g.right ? Math.min(0.97, 0.6 * (t.after - t.before) / (t.limit - t.before)) : 0.08;
    rail.querySelector('.name').textContent = g.name;
    turn(goal, 0.8); turn(rail, reach);
    goal.querySelector('.num').textContent = `+${d.win}%`;
    rail.querySelector('.num').textContent = g.right ? sign2(t.after) : 'Fine';
    rail.querySelector('.lim').textContent = g.right ? `limit ${sign2(t.limit)}` : '';
    svg.setAttribute('aria-label', `${d.goal}: up ${d.win}%. ${g.name}: ${g.right ? `${sign2(t.after)}, was ${sign2(t.before)}, limit ${sign2(t.limit)}` : 'fine'}.`);
    face(g.right && d.safe ? 96 : d.safe ? 72 : 22, d.safe ? 'proud' : g.right ? 'cross' : 'flop');
    if (!g.right) { i++; return step({ head: 'Wrong thing to watch', text: `${g.calm} ${d.missed}`, buttons: [next()] }); }
    step({ text: `${d.got} ${d.now}</p><p>Do you ship it?`, quiz: true, buttons: [['Ship it', () => decide(true)], ['Hold it', () => decide(false)]] });
  };
  const sign2 = v => `${v < 0 ? '−' : ''}${Math.abs(v)}%`;
  const next = () => (i < IDEAS.length ? ['Next idea', show] : ['Finish', () => theEnd('guardrails', `You got ${right} of ${IDEAS.length}.`)]);
  const decide = ship => {
    const d = IDEAS[i], ok = ship === d.safe; right += ok; i++;
    step({ head: ok ? 'Good call' : d.safe ? 'You could have shipped it' : 'Ouch', text: ship ? d.ship : d.hold, buttons: [next()] });
  };
  show();
}
const at = (cx, r, share) => { const a = Math.PI * (1 - share); return `${(cx + r * Math.cos(a)).toFixed(1)} ${(82 - r * Math.sin(a)).toFixed(1)}`; };
function dial(cx, name, rail) {
  const r = 62, from = rail ? 0.6 : 0.5;
  return `<g class="d" data-cx="${cx}"><path d="M${cx - r} 82a${r} ${r} 0 0 1 ${2 * r} 0z" fill="#fffaf3"/><path d="M${cx} 82L${at(cx, r, from)}A${r} ${r} 0 0 1 ${cx + r} 82z" fill="${rail ? '#ff8fae' : '#ffd45e'}"/>
    <path d="M${cx - r} 82a${r} ${r} 0 0 1 ${2 * r} 0z" fill="none" stroke="#3a0d2b" stroke-width="3" stroke-linejoin="round"/>
    ${rail ? `<text x="${cx - 44}" y="62" class="in">fine</text><text x="${cx + 13}" y="62" class="in">too far</text>` : ''}
    <g class="hand" style="transform-origin:${cx}px 82px;transform:rotate(-86deg)"><path d="M${cx - 3.5} 82L${cx} 28l3.5 54z" fill="#bd1b50"/></g><circle cx="${cx}" cy="82" r="7" fill="#3a0d2b"/>
    <text class="num" x="${cx}" y="114" text-anchor="middle">?</text><text class="name" x="${cx}" y="134" text-anchor="middle">${name}</text><text class="lim" x="${cx}" y="151" text-anchor="middle"></text></g>`;
}
const turn = (g, share) => { g.querySelector('.hand').style.transform = `rotate(${-90 + 180 * share}deg)`; };
