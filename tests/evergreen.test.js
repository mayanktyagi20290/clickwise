'use strict';
const { load, test, assert, report } = require('./lib/harness');
const X = load(['evergreen.js']).CW_EVERGREEN;
const H = 'https://acme.test';
const month = i => ({ s: `2026-${String(i).padStart(2, '0')}-01`, e: new Date(Date.UTC(2026, i, 0)).toISOString().slice(0, 10) });
const periods = [1, 2, 3, 4, 5, 6, 7, 8].map(i => ({ ...month(i), rows: [
  { p: H + '/steady', clicks: 300 }, { p: H + '/spiky', clicks: i === 4 ? 2000 : 50 },
  { p: H + '/gap', clicks: i === 3 ? 0 : 100 }, { p: H + '/guide-2026', clicks: 100 }] }));
test('keeps steady pages, drops spiky and gappy ones, flags a year in the address', () => {
  const R = X.detect(periods);
  assert.equal(R.pages.map(p => p.path).join(), '/steady,/guide-2026');
  assert.equal(R.pages[1].year, '2026');
  assert.equal(X.detect(periods.slice(0, 5)).ready, false);
});
test('concentration', () => {
  const c = X.concentration([{ p: H + '/a', clicks: 90 }, { p: H + '/b', clicks: 10 }]);
  assert.equal(c.top1, 90); assert.equal(c.level, 'high');
  assert.equal(X.concentration([]), null);
});
process.exit(report('evergreen') ? 1 : 0);
