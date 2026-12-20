// Tests for content decay (decay.js).
'use strict';
const { load, test, assert, report } = require('./lib/harness');
const W = load(['engine.js', 'demo.js', 'decay.js']);
const X = W.CW_DECAY;
const H = 'https://acme.test';
// seven 2-week windows from a clicks series per page; impressions and position per page optional
const periods = (pages) => Array.from({ length: 7 }, (_, i) => ({ rows: Object.entries(pages).map(([path, o]) => ({ p: H + path, clicks: o.c[i], impr: o.i ? o.i[i] : 1000, pos: o.pos ? o.pos[i] : 5 })) }));

test('windows: seven 2-week windows ending on the last day, a year earlier lined up by weekday', () => {
  const w = X.windows('2026-12-17');
  assert.equal(w.w.length, 7); assert.equal(w.w[6].e, '2026-12-17'); assert.equal(w.w[6].s, '2026-12-04'); assert.equal(w.w[0].s, '2026-09-11');
  assert.equal(w.early.e, w.w[1].e); assert.equal(w.yoy[1].e, '2025-12-18');
});
test('flags a steady slide, ranks by clicks at stake, leaves out one-day drops and small pages', () => {
  const R = X.detect(periods({
    '/slide': { c: [100, 92, 85, 78, 70, 62, 55], pos: [4, 4.2, 4.6, 5, 5.4, 5.8, 6] },
    '/early': { c: [60, 60, 58, 56, 54, 51, 49] },
    '/cliff': { c: [100, 100, 100, 100, 50, 50, 50] },
    '/flat': { c: [80, 82, 79, 81, 80, 83, 80] },
    '/tiny': { c: [10, 9, 8, 7, 6, 5, 4] }
  }), null);
  assert.equal(R.pages.map(r => r.path).join(), '/slide,/early');
  assert.equal(R.sudden, 1);
  const s = R.pages[0]; assert.equal(s.cause.kind, 'rank'); assert.equal(s.stage, 'fading'); assert.near(s.lost, (192 - 117) / 28 * 30, 0.01);
  assert.equal(R.pages[1].stage, 'early');
});
test('cause: CTR drop, fewer impressions, shows for fewer searches', () => {
  const R = X.detect(periods({
    '/ctr': { c: [100, 92, 85, 78, 70, 62, 55] },
    '/demand': { c: [100, 92, 85, 78, 70, 62, 55], i: [1000, 920, 850, 780, 700, 620, 550] },
    '/lost': { c: [100, 92, 85, 78, 70, 62, 55], i: [1000, 850, 700, 550, 400, 300, 250] }
  }), null);
  const k = p => R.pages.find(r => r.path === p).cause.kind;
  assert.equal(k('/ctr'), 'ctr'); assert.equal(k('/demand'), 'demand'); assert.equal(k('/lost'), 'lost');
});
test('a slide that happened over the same weeks last year is a seasonal dip', () => {
  const per = periods({ '/monsoon': { c: [100, 92, 85, 78, 70, 62, 55] }, '/boots': { c: [100, 92, 85, 78, 70, 62, 55] } });
  const yoy = [{ rows: [{ p: H + '/monsoon', clicks: 180, impr: 2000, pos: 5 }, { p: H + '/boots', clicks: 180, impr: 2000, pos: 5 }] }, { rows: [{ p: H + '/monsoon', clicks: 100, impr: 1200, pos: 5 }, { p: H + '/boots', clicks: 178, impr: 2000, pos: 5 }] }];
  const R = X.detect(per, yoy);
  assert.equal(R.seasonal.map(r => r.path).join(), '/monsoon'); assert.equal(R.pages.map(r => r.path).join(), '/boots');
});
test('a page missing from a window that hit its row limit is unknown, not zero', () => {
  const per = periods({ '/a': { c: [100, 92, 85, 78, 70, 62, 55] } });
  per[6] = { rows: [], trunc: true };
  assert.equal(X.detect(per, null).pages.length, 0);
});
test('queries: which searches carried the fall and how', () => {
  const Q = X.queries({ rows: [{ q: 'a#b', clicks: 50, impr: 500, pos: 3 }, { q: 'gone', clicks: 20, impr: 300, pos: 6 }, { q: 'held', clicks: 10, impr: 100, pos: 2 }] },
    { rows: [{ q: 'a#b', clicks: 25, impr: 480, pos: 5 }, { q: 'held', clicks: 11, impr: 100, pos: 2 }] });
  assert.equal(Q.rows[0].q, 'a#b'); assert.equal(Q.rows[0].how, 'Rank slipped');
  assert.equal(Q.rows.find(r => r.q === 'gone').how, 'No longer shows');
  assert.equal(Q.main.how, 'Rank slipped'); assert.equal(Q.lost, 45);
});
test('sample data: fading pages with each cause, seasonal dips set aside, one sudden drop left out', () => {
  const D = W.CW_DEMO.build(), w = X.windows(D.end);
  const R = X.detect(W.CW_DEMO.history(D, 'page', w.w), W.CW_DEMO.history(D, 'page', w.yoy));
  const kinds = new Set(R.pages.map(r => r.cause.kind));
  ['rank', 'ctr', 'demand', 'lost'].forEach(k => assert.ok(kinds.has(k), 'has ' + k));
  assert.ok(R.pages.some(r => r.stage === 'early'));
  assert.ok(R.seasonal.some(r => /rajmachi|valley-of-flowers/.test(r.path)));
  assert.ok(!R.pages.some(r => /best-treks-in-india/.test(r.path))); assert.ok(R.sudden >= 1);
  const q = W.CW_DEMO.history(D, 'query', [w.early, w.late], 'https://www.trailcraft.co/gear/hiking-boots');
  assert.equal(X.queries(q[0], q[1]).main.how, 'Rank slipped');
});
process.exit(report('decay') ? 1 : 0);
