'use strict';
const { load, test, assert, report } = require('./lib/harness');
const X = load(['pagesearches.js']).CW_PAGESEARCH;
const r = (q, clicks, impr, pos) => ({ q, clicks, impr, pos });
test('new, lost and dropped', () => {
  const C = X.compare({ rows: [r('old', 5, 50, 3), r('slip', 9, 90, 4), r('same', 1, 10, 5)] }, { rows: [r('slip', 4, 90, 6), r('same', 1, 10, 5), r('fresh', 0, 20, 9)] });
  assert.equal(C.fresh.map(x => x.q).join(), 'fresh'); assert.equal(C.lost.map(x => x.q).join(), 'old'); assert.equal(C.dropped.map(x => x.q).join(), 'slip');
  assert.equal(X.ranges('2026-12-20', 28)[0].e, '2026-11-22');
});
process.exit(report('pagesearches') ? 1 : 0);
