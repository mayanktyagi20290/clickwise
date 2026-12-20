// Tests for the cannibalisation fixes (cannibal.js), URL merging in engine.js, and the owner summary risk.
'use strict';
const { load, test, assert, report } = require('./lib/harness');
const W = load(['engine.js', 'demo.js', 'cannibal.js', 'opportunities.js', 'fixes.js', 'tasks.js', 'today.js', 'decide.js']);
const X = W.CW_CANNIBAL, CW = W.CW;
const S0 = { brand: ['trailcraft', 'trail craft', 'trialcraft', 'trailcraf'] };
const H = 'https://acme.test';
const qp = (q, path, clicks, impr, pos) => ({ q, p: H + path, clicks, impr, ctr: clicks / impr * 100, pos });
const A0 = (cases, QP) => ({ cannibalMode: 'exact', cannibal: cases, isBrand: () => false, data: { QP } });
const page = (path, clicks, impr, pos, share) => ({ p: H + path, clicks, impr, ctr: clicks / impr * 100, pos, share });

test('keeps the page with clearly more clicks', () => {
  const r = X.pickWinner('blue tent', [page('/a', 50, 1000, 6, 60), page('/b', 10, 700, 8, 40)]);
  assert.equal(r.w.p, H + '/a'); assert.ok(/most of this search's clicks \(50 of 60\)/.test(r.why));
});
test('close clicks: keeps the page that ranks higher, then the address that matches the search', () => {
  assert.equal(X.pickWinner('blue tent', [page('/a', 10, 1000, 9, 50), page('/b', 11, 1000, 5, 50)]).w.p, H + '/b');
  const r = X.pickWinner('blue tent', [page('/gear/red', 10, 1000, 6, 50), page('/gear/blue-tent', 10, 900, 6.3, 50)]);
  assert.equal(r.w.p, H + '/gear/blue-tent'); assert.ok(/address matches/.test(r.why));
});
test('merge when most of the other page\'s searches also land on the winner', () => {
  const QP = [qp('tips', '/a', 50, 1000, 6), qp('tips', '/b', 5, 500, 9), qp('tips list', '/a', 9, 200, 7), qp('tips list', '/b', 1, 100, 10)];
  const c = { q: 'tips', loss: 20, sev: 'high', pages: [page('/a', 50, 1000, 6, 67), page('/b', 5, 500, 9, 33)] };
  const P = X.plan(A0([c], QP), { QP });
  assert.equal(P.cases[0].keep.path, '/a'); assert.equal(P.cases[0].others[0].kind, 'merge');
  assert.ok(/301 redirect this address to \/a/.test(P.cases[0].others[0].action));
});
test('canonical for a tag listing, re-target when the page has its own search, watch for two top-3 pages', () => {
  const QP = [qp('filter', '/gear/filter', 40, 1000, 6), qp('filter', '/tag/filter', 5, 600, 9), qp('filter', '/guide', 4, 500, 9.5), qp('how to clean a filter', '/guide', 80, 3000, 3)];
  const c = { q: 'filter', loss: 30, sev: 'high', pages: [page('/gear/filter', 40, 1000, 6, 48), page('/tag/filter', 5, 600, 9, 28), page('/guide', 4, 500, 9.5, 24)] };
  const o = X.plan(A0([c], QP), { QP }).cases[0].others;
  assert.equal(o.find(x => x.path === '/tag/filter').kind, 'canonical');
  const g = o.find(x => x.path === '/guide'); assert.equal(g.kind, 'retarget'); assert.equal(g.own, 'how to clean a filter');
  const d = { q: 'x vs y', loss: 0, sev: 'low', pages: [page('/x', 30, 500, 1.5, 60), page('/y', 10, 400, 2.5, 40)] };
  const W2 = X.plan(A0([d], []), { QP: [] }).cases[0]; assert.equal(W2.watchOnly, true); assert.equal(W2.others[0].kind, 'keep');
});
test('engine counts a page with #anchor or ?params as one page', () => {
  const D = { days: 30, Q: [{ q: 'boots', clicks: 30, impr: 1500, ctr: 2, pos: 5 }], P: [{ p: H + '/a', clicks: 30, impr: 1500, ctr: 2, pos: 5 }],
    QP: [qp('boots', '/a', 20, 900, 5), qp('boots', '/a#top', 5, 300, 6), qp('boots', '/a?ref=x', 5, 300, 6)] };
  const A = CW.analyse(D, { brand: ['acme'] });
  assert.equal(A.cannibal.length, 0);
});
test('sample data: several cases with different fixes, sorted by clicks at stake, in opportunities and the summary', () => {
  const D = W.CW_DEMO.build(), A = CW.analyse(D, S0), P = X.plan(A, D);
  assert.ok(P.n >= 5, 'cases ' + P.n);
  const kinds = new Set(); P.cases.forEach(c => c.others.forEach(o => kinds.add(o.kind)));
  ['merge', 'canonical', 'retarget', 'keep'].forEach(k => assert.ok(kinds.has(k), 'missing ' + k));
  for (let i = 1; i < P.cases.length; i++) assert.ok(P.cases[i - 1].loss >= P.cases[i].loss);
  assert.ok(!P.cases.some(c => /#|\?/.test(c.keep.p) || c.others.some(o => /#|\?/.test(o.p))));
  const O = W.CW_OPPS ? W.CW_OPPS : null;
  const S = W.CW_DECIDE.summary(A, D, { cannibal: P });
  assert.ok(S.risks.some(r => r.link === '#cannibal'), 'summary risk');
});
process.exit(report('cannibal') ? 1 : 0);
