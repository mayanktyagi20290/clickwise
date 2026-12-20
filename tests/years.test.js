// Tests for searches with a year (years.js).
'use strict';
const { load, test, assert, report } = require('./lib/harness');
const W = load(['engine.js', 'demo.js', 'years.js']);
const X = W.CW_YEARS, CW = W.CW;
const H = 'https://acme.test';
const q = (q, clicks, impr, pos) => ({ q, clicks, impr, ctr: impr ? clicks / impr * 100 : 0, pos });
const qp = (q, path, impr) => ({ q, p: H + path, clicks: 1, impr, pos: 5 });

test('finds years in searches, not other numbers', () => {
  assert.equal(X.yearOf('best laptops 2027', 2026), 2027);
  assert.equal(X.yearOf('shoes under 2000', 2026), null);
  assert.equal(X.yearOf('top 20250 list', 2026), null);
  assert.equal(X.yearOf('/blog/best-treks-2026', 2026), 2026);
});
test('flags an older year in the address, early pages for next year, growth vs before', () => {
  const A = { days: 30, isBrand: s => /acme/.test(s), Q: [q('best treks 2027', 50, 2000, 6), q('best treks 2026', 80, 3000, 5), q('trek dates 2027', 10, 400, 8), q('acme 2027', 9, 100, 1), q('shoes under 2000', 5, 900, 7)] };
  const D = { days: 30, prevQ: [q('best treks 2027', 2, 100, 9)], QP: [qp('best treks 2027', '/blog/best-treks-2026#top', 2000), qp('best treks 2026', '/blog/best-treks-2026', 3000), qp('trek dates 2027', '/trek', 400)] };
  const R = X.detect(A, D, { now: 2026 });
  assert.equal(R.rows.length, 3);
  assert.equal(R.years.map(y => y.year).join(), '2027,2026');
  const o = R.pages.find(p => p.kind === 'outdated'); assert.equal(o.path, '/blog/best-treks-2026'); assert.equal(o.pageYear, 2026); assert.equal(o.year, 2027);
  assert.ok(/title, H1, meta description and content to 2027/.test(o.fix));
  assert.equal(R.pages.find(p => p.kind === 'early').path, '/trek');
  const u = R.upcoming.find(r => r.q === 'best treks 2027'); assert.equal(u.pImpr, 100); assert.equal(Math.round(u.change), 1900);
  assert.equal(R.upcoming.find(r => r.q === 'trek dates 2027').change, null);
});
test('sample data shows next year rising and a page to update', () => {
  const D = W.CW_DEMO.build(), A = CW.analyse(D, { brand: ['trailcraft'] }), R = X.detect(A, D, { now: 2026 });
  assert.ok(R.upcoming.length >= 4); assert.ok(R.pages.some(p => p.kind === 'outdated'));
  assert.ok(R.upcoming.every(r => r.year === 2027));
});
process.exit(report('years') ? 1 : 0);
