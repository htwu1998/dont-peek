import test from 'node:test';
import assert from 'node:assert/strict';
import { Z05, rng, chanceToFind } from '../stats.js';
import { CROWD, WORTH, FINDINGS, CLAIMS, IDEAS, MENU, watchAndFlip, compare } from '../lessons.js';

test('sample size: the formula matches counting customers one by one', () => {
  const random = rng(42), TESTS = 4000;
  for (const [p2, n] of [[CROWD.better, 2000], [CROWD.better, CROWD.enough]]) {
    let found = 0;
    for (let i = 0; i < TESTS; i++) {
      let a = 0, b = 0;
      for (let k = 0; k < n; k++) { if (random() < CROWD.old) a++; if (random() < p2) b++; }
      const pool = (a + b) / (2 * n), z = (b - a) / n / Math.sqrt(2 * pool * (1 - pool) / n);
      if (z > Z05) found++;
    }
    assert.ok(Math.abs(found / TESTS - chanceToFind(CROWD.old, p2, n)) < 0.025, `n=${n}: ${found / TESTS}`);
  }
});

test('sample size: half the difference needs about four times the crowd', () => {
  assert.ok(Math.abs(chanceToFind(CROWD.old, CROWD.better, CROWD.enough) - 0.8) < 0.01);
  assert.ok(Math.abs(chanceToFind(CROWD.old, CROWD.slightlyBetter, CROWD.enough * 4) - 0.8) < 0.01);
  assert.ok(chanceToFind(CROWD.old, CROWD.slightlyBetter, CROWD.enough * 2) < 0.55);
});

test('significance: a stamp means the range leaves out zero, and answers follow one rule', () => {
  for (const f of FINDINGS) {
    assert.equal(f.stamped, f.low > 0 || f.high < 0, f.idea);
    assert.equal(f.answer, f.low >= WORTH ? 'ship' : f.high < WORTH ? 'drop' : 'wait', f.idea);
  }
  assert.ok(FINDINGS.some(f => f.stamped && f.answer === 'drop') && FINDINGS.some(f => !f.stamped && f.answer === 'wait'));
});

test('causation: every claim looks convincing, and the coin flip gets each one right', () => {
  for (const claim of CLAIMS) {
    const dots = watchAndFlip(claim), saw = compare(dots, 'noticed', 'seen'), flip = compare(dots, 'flipped', 'tested');
    assert.ok(saw.gap > 20 && saw.p < 0.001, 'what we noticed is a big gap');
    assert.equal(flip.p < 0.05, claim.works);
    assert.ok(Math.abs(flip.gap - claim.effect) < 2);
    assert.ok(claim.works ? flip.gap < saw.gap : Math.abs(flip.gap) < 2);
  }
});

test('causation: over many experiments the useless umbrella is fooled by luck about 5% of the time', () => {
  let fooled = 0;
  for (let seed = 1; seed <= 4000; seed++) if (compare(watchAndFlip({ ...CLAIMS[0], seed }), 'flipped', 'tested').p < 0.05) fooled++;
  assert.ok(Math.abs(fooled / 4000 - 0.05) < 0.012, `${fooled / 40}%`);
});

test('guardrails: one right guardrail per idea, and both ship and hold come up', () => {
  for (const idea of IDEAS) assert.equal(idea.guards.filter(g => g.right).length, 1);
  assert.deepEqual(IDEAS.map(i => i.safe), [false, true, false]);
});

test('the menu has a distinct link for every lesson', () => {
  assert.equal(new Set(MENU.map(m => m.id)).size, MENU.length);
});
