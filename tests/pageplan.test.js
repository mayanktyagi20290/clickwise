'use strict';
const { load, test, assert, report } = require('./lib/harness');
const X = load(['pageplan.js']).CW_PAGEPLAN;
const p = (path, clicks, impr, pos) => ({ p: 'https://a.test/' + path, clicks, impr, pos });
test('one verdict per page', () => {
  const R = X.plan([p('big', 500, 5000, 2), p('small', 2, 800, 12), p('ctr', 3, 900, 6), p('up', 30, 900, 12), p('dead', 0, 5, 40), p('x', 40, 700, 3)],
    [{ q: 'shoes', p: 'https://a.test/big', impr: 100 }, { q: 'shoes', p: 'https://a.test/small', impr: 100 }]);
  const v = k => R.find(r => r.path === '/' + k).verdict;
  assert.deepEqual(['big', 'small', 'ctr', 'up', 'dead', 'x'].map(v).join(), 'protect,merge,title,update,review,keep');
  assert.equal(R.find(r => r.path === '/big').queries, 1);
});
process.exit(report('pageplan') ? 1 : 0);
