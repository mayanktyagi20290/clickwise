// Tests for the AI Overview impact detector (aio.js), its opportunity type and the owner summary risk.
'use strict';
const { load, test, assert, report } = require('./lib/harness');
const W = load(['engine.js', 'demo.js', 'aio.js', 'opportunities.js', 'priority.js', 'fixes.js', 'tasks.js', 'today.js', 'decide.js']);
const X = W.CW_AIO, CW = W.CW;
const q = (q, clicks, impr, pos) => ({ q, clicks, impr, ctr: impr ? clicks / impr * 100 : 0, pos });
const A0 = (Q, extra) => ({ Q, days: 30, isBrand: s => /acme/.test(s), ...(extra || {}) });

test('flags a search whose impressions and rank held but CTR fell sharply', () => {
  const D = { days: 30, prevQ: [q('how to tie boots', 100, 1000, 3), q('boots', 100, 1000, 3)], QP: [{ q: 'how to tie boots', p: 'https://acme.test/guide', clicks: 40, impr: 1000, pos: 3 }] };
  const r = X.detect(A0([q('how to tie boots', 40, 1050, 3.2), q('boots', 95, 1000, 3)]), D);
  assert.equal(r.ready, true); assert.equal(r.rows.length, 1);
  const x = r.rows[0];
  assert.equal(x.q, 'how to tie boots'); assert.equal(x.page.path, '/guide'); assert.equal(x.question, true); assert.equal(x.strength, 'strong');
  assert.near(x.pts, 10 - 40 / 1050 * 100, 1e-9);
  assert.equal(x.lost, Math.round(1050 * x.pts / 100)); assert.equal(r.lost, x.lost);
  assert.ok(/40–60 word direct answer/.test(x.fix) && /FAQ/.test(x.fix));
  assert.equal(r.pages[0].lost, x.lost);
});
test('skips falling demand, falling rank, brand, small searches and small drops', () => {
  const D = { days: 30, prevQ: [q('a demand', 100, 1000, 3), q('b rank', 100, 1000, 3), q('acme login', 100, 1000, 1), q('c small', 4, 60, 3), q('d mild', 100, 1000, 3), q('e page two', 100, 1000, 12)] };
  const r = X.detect(A0([q('a demand', 40, 700, 3), q('b rank', 40, 1000, 6), q('acme login', 20, 1000, 1), q('c small', 1, 70, 3), q('d mild', 80, 1000, 3), q('e page two', 30, 1000, 12)]), D);
  assert.equal(r.rows.length, 0);
});
test('previous period is scaled to the same number of days', () => {
  // previous period is 60 days: 2000 impressions there are 1000 for 30 days
  const D = { days: 30, prevDays: 60, prevQ: [q('trail map', 200, 2000, 4)] };
  const r = X.detect(A0([q('trail map', 40, 1000, 4)]), D);
  assert.equal(r.rows.length, 1); assert.equal(r.rows[0].pImpr, 1000); assert.equal(r.rows[0].question, false);
  assert.ok(/answer-first summary/.test(r.rows[0].fix));
});
test('no comparison period: not ready, with a reason', () => {
  const r = X.detect(A0([]), { days: 30 });
  assert.equal(r.ready, false); assert.ok(r.reason.length > 0);
});
test('sample data shows the AI Overview pattern, and it reaches priorities and the owner summary', () => {
  const D = W.CW_DEMO.build(), A = CW.analyse(D, { brand: ['trailcraft', 'trail craft'] });
  const r = X.detect(A, D);
  assert.ok(r.rows.length >= 4, 'several searches flagged on the sample');
  assert.ok(r.rows.some(x => x.q === 'how to pack a backpack'));
  assert.ok(r.rows.every(x => x.page), 'each has its ranking page');
  const O = W.CW_OPPS.build(A, D), it = O.items.filter(i => i.type === 'ai-shift');
  assert.equal(it.length, r.rows.length);
  assert.ok(it.every(i => i.confidence.score <= 69 && i.impact.kind === 'recovery' && !i.impact.counted), 'capped at Medium, never added to totals');
  A.opps = O;
  const P = W.CW_PRIORITY.build(A, D, {});
  assert.ok(P.items.some(g => g.items.some(i => i.type === 'ai-shift')), 'reaches the priority list');
  const S = W.CW_DECIDE.summary(A, D, { aio: r });
  assert.ok(S.risks.some(x => /AI answers/.test(x.text) && x.link === '#aio'), 'owner summary risk');
});
report('aio');
