// Tests for the seasonal planner (seasons.js).
'use strict';
const { load, test, assert, report } = require('./lib/harness');
const W = load(['engine.js', 'demo.js', 'seasons.js']);
const X = W.CW_SEASONS;
const H = 'https://acme.test';
// monthly impressions per page over the months from months(); f(monthIndex 0–11) gives a page's factor
const build = (latest, earliest, pages) => X.months(latest, earliest).map(m => ({ ...m, rows: Object.entries(pages).map(([path, f]) => { const v = f(+m.m.slice(5, 7) - 1, m.m); return v == null ? null : { p: H + path, clicks: v / 10 * m.days / 30.4, impr: v * m.days / 30.4 }; }).filter(Boolean) }));

test('months: calendar months with partial ends, short ones dropped', () => {
  const M = X.months('2026-12-17', '2025-08-24');
  assert.equal(M[0].m, '2025-08'); assert.equal(M[0].days, 8); assert.equal(M[M.length - 1].m, '2026-12'); assert.equal(M[M.length - 1].full, false);
  assert.equal(M.length, 17);
  assert.equal(X.months('2026-12-03', '2025-08-28').slice(-1)[0].m, '2026-11'); // 3 days of December is too short
});
test('finds a yearly peak, its season and the date to update by; upcoming first', () => {
  const R = X.detect(build('2026-12-17', '2025-08-24', {
    '/march': m => [100, 150, 400, 120, 100, 100, 100, 100, 100, 100, 100, 100][m],
    '/winter': m => [400, 150, 100, 100, 100, 100, 100, 100, 100, 100, 160, 380][m],
    '/flat': m => 200 + m,
    '/news': (m, ym) => ym === '2026-04' ? 900 : 100 // once, and the same month last year... not in the data
  }), { latest: '2026-12-17', dim: 'page' });
  const k = p => R.items.find(r => r.p === H + p);
  assert.ok(R.fullYear); assert.ok(!k('/flat'));
  const mar = k('/march'); assert.equal(mar.peakLabel, 'March 2026'); assert.equal(mar.season, 'February to March'); assert.equal(mar.updateBy, '2027-01-01'); assert.equal(mar.status, 'soon');
  assert.ok(/Update it by 1 Jan 2027/.test(mar.say));
  const win = k('/winter'); assert.equal(win.status, 'in'); assert.equal(win.seen, 'twice'); assert.equal(win.season, 'November to February');
  assert.equal(R.items[0].p, H + '/winter');
});
test('a one-off spike that did not come back the same month is not a season', () => {
  const R = X.detect(build('2026-12-17', '2025-08-24', { '/spike': (m, ym) => ym === '2025-10' ? 900 : 100 }), { latest: '2026-12-17', dim: 'page' });
  assert.equal(R.items.length, 0);
});
test('a rise to the last month is not a season yet', () => {
  const R = X.detect(build('2026-12-17', '2025-08-24', { '/rise': (m, ym) => ym >= '2026-11' ? 500 : 100 }), { latest: '2026-12-17', dim: 'page' });
  assert.equal(R.items.length, 0);
});
test('short data: says it is not a full year; under 6 months it is not ready', () => {
  const R = X.detect(build('2026-12-17', '2026-04-01', { '/june': m => m === 5 ? 600 : 100 }), { latest: '2026-12-17', dim: 'page' });
  assert.equal(R.fullYear, false); assert.equal(R.months, 9); assert.equal(R.items[0].seen, 'once'); assert.equal(R.items[0].conf, 'Low');
  assert.equal(X.detect(build('2026-12-17', '2026-08-01', { '/x': () => 100 }), { latest: '2026-12-17', dim: 'page' }).ready, false);
});
test('searches: brand left out, page attached', () => {
  const M = X.months('2026-12-17', '2025-08-24').map(m => ({ ...m, rows: [{ q: 'summer trek', clicks: 10, impr: +m.m.slice(5, 7) === 6 ? 900 : 100 }, { q: 'acme summer', clicks: 10, impr: +m.m.slice(5, 7) === 6 ? 900 : 100 }] }));
  const R = X.detect(M, { latest: '2026-12-17', dim: 'query', isBrand: q => /acme/.test(q), pageOf: q => ({ p: H + '/summer', path: '/summer' }) });
  assert.equal(R.items.length, 1); assert.equal(R.items[0].q, 'summer trek'); assert.equal(R.items[0].path, '/summer'); assert.equal(R.items[0].updateBy, '2027-05-01');
});
test('sample data: winter treks in season, spring treks coming up, monsoon later', () => {
  const D = W.CW_DEMO.build(), M = X.months(D.end, new Date(Date.parse(D.end) - 480 * 864e5).toISOString().slice(0, 10));
  const R = X.detect(W.CW_DEMO.history(D, 'page', M).map((p, i) => ({ ...M[i], ...p })), { latest: D.end, dim: 'page' });
  const k = p => R.items.find(r => r.p.endsWith(p));
  assert.ok(k('/kedarkantha-trek')); assert.ok(k('/triund-trek')); assert.ok(k('/rajmachi-trek'));
  assert.ok(!k('/hiking-boots'));
  assert.equal(k('/rajmachi-trek').peakLabel.split(' ')[0], 'July');
});
process.exit(report('seasons') ? 1 : 0);
