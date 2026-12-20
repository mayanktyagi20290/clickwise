// Tests for the business decision modules (decide.js) and money pages in Today's 5 actions (today.js).
'use strict';
const { load, test, assert, report } = require('./lib/harness');
const W = load(['engine.js', 'demo.js', 'fixes.js', 'tasks.js', 'today.js', 'decide.js']);
const X = W.CW_DECIDE, T = W.CW_TODAY, CW = W.CW;
const S0 = { brand: ['acme'] };
const q = (q, clicks, impr, pos) => ({ q, clicks, impr, ctr: impr ? clicks / impr * 100 : 0, pos });
const pg = (path, clicks, impr, pos) => ({ p: 'https://acme.test' + path, clicks, impr, ctr: impr ? clicks / impr * 100 : 0, pos });
const days = (n, c, i, start = '2026-06-01') => Array.from({ length: n }, (_, k) => { const d = new Date(start + 'T00:00:00Z'); d.setUTCDate(d.getUTCDate() + k); return { d: d.toISOString().slice(0, 10), clicks: c, impr: i, ctr: c / i * 100, pos: 8 }; });

test('money entries: a path matches one page, a trailing slash matches the folder', () => {
  assert.equal(X.normEntry('https://acme.test/pricing?x=1'), '/pricing');
  assert.equal(X.normEntry('products/'), '/products/');
  assert.equal(X.normEntry('  '), null);
  const m = X.matcher(['/pricing', '/products/']);
  assert.equal(m('https://acme.test/pricing'), '/pricing');
  assert.equal(m('/pricing-old'), null);
  assert.equal(m('/products'), '/products/');
  assert.equal(m('/products/boots'), '/products/');
  assert.equal(X.matcher([])('/pricing'), null);
});
test('money suggestions: pricing, product and contact pages not yet tagged, by clicks', () => {
  const P = [pg('/pricing', 50, 900, 4), pg('/blog/x', 500, 9000, 3), pg('/contact-us', 20, 300, 5), pg('/products/boots', 80, 2000, 6)].map(r => ({ ...r, path: CW.pathOf(r.p) }));
  assert.deep(X.suggestMoney(P, ['/pricing']).map(s => s.path), ['/products/boots', '/contact-us']);
});
test('money rows: totals, share and change against a scaled previous period', () => {
  const D = { site: 'acme.test', source: 'file', days: 10, Q: [q('boots', 10, 100, 3)], P: [pg('/pricing', 40, 400, 4), pg('/products/a', 20, 500, 6), pg('/products/b', 10, 100, 2), pg('/blog', 30, 900, 5)], C: days(10, 10, 190), prevP: [pg('/pricing', 10, 100, 5)], prevC: days(5, 10, 100, '2026-05-27') };
  const A = CW.analyse(D, S0);
  const r = X.moneyRows(A, D, ['/pricing', '/products/']);
  assert.equal(r[0].clicks, 40); assert.near(r[0].prev.clicks, 20, 1e-9, 'previous 5 days scaled to 10'); assert.near(r[0].change.clicks, 100, 1e-9);
  assert.equal(r[1].pages, 2); assert.equal(r[1].clicks, 30); assert.near(r[1].pos, (6 * 500 + 2 * 100) / 600, 1e-9); assert.equal(r[1].change.clicks, null);
  assert.ok(r[0].share > 0 && r[0].share < 100);
});
test('Today\'s 5 actions: money pages first, score order kept, rows flagged', () => {
  const it = (id, path) => ({ id, score: 50, typeLabel: 'Fix', action: 'Do', subject: { kind: 'query', label: 'q' + id }, page: { url: 'https://acme.test' + path, path }, items: [], primary: {}, impact: { kind: 'growth', lo: 1, hi: 5 }, task: null });
  const P = { items: [it('a', '/blog/a'), it('b', '/pricing'), it('c', '/blog/c'), it('d', '/products/x'), it('e', '/blog/e'), it('f', '/blog/f')] };
  const r = T.pick(P, 5, X.matcher(['/pricing', '/products/']));
  assert.deep(r.map(x => x.id), ['b', 'd', 'a', 'c', 'e']);
  assert.deep(r.map(x => x.money), [true, true, false, false, false]);
  assert.deep(T.pick(P, 5).map(x => x.id), ['a', 'b', 'c', 'd', 'e'], 'no money pages: plain score order');
  assert.equal(T.pick(P, 5)[0].money, false);
});
test('demand radar: needs a comparison period', () => {
  const D = { site: 's', source: 'file', days: 10, Q: [q('hiking boots', 5, 100, 4)], P: [pg('/a', 5, 100, 4)], C: days(10, 1, 10) };
  const d = X.demand(CW.analyse(D, S0), D);
  assert.equal(d.ready, false); assert.ok(/comparison/.test(d.reason));
});
test('demand radar: rising and falling topics, growing questions and new searches; brand left out', () => {
  const Q = [q('hiking boots women', 10, 800, 6), q('best hiking boots', 10, 700, 5), q('how to clean hiking boots', 4, 300, 7), q('rain jacket', 3, 100, 9), q('acme boots', 50, 900, 1), q('trekking poles carbon', 2, 200, 8)];
  const prevQ = [q('hiking boots women', 5, 300, 7), q('best hiking boots', 5, 300, 6), q('how to clean hiking boots', 1, 100, 9), q('rain jacket', 20, 900, 6), q('acme boots', 10, 100, 1)];
  const D = { site: 'acme.test', source: 'file', days: 10, Q, P: [pg('/a', 80, 3000, 4)], C: days(10, 8, 300), prevQ, prevC: days(10, 4, 170, '2026-05-22') };
  const A = CW.analyse(D, S0), d = X.demand(A, D, { floor: 50 });
  assert.ok(d.ready);
  assert.equal(d.rising[0].key, 'hiking boots'); assert.equal(d.rising[0].topic, 'hiking boots women'); assert.equal(d.rising[0].impr, 1800); assert.equal(d.rising[0].pImpr, 700);
  assert.ok(!d.rising.some(t => /acme/.test(t.topic + t.q.join())), 'brand searches are not demand topics');
  assert.equal(d.falling[0].topic, 'rain jacket'); assert.equal(d.rising[0].q.length, 2);
  assert.deep(d.questions.map(r => r.q), ['how to clean hiking boots']);
  assert.deep(d.fresh.map(r => r.q), ['trekking poles carbon']);
});
test('topic candidates drop stop words, question words and years', () => {
  assert.deep(X.candidates('how to choose hiking boots 2026'), ['choose hiking', 'hiking boots']);
  assert.deep(X.candidates('what is seo'), ['seo']);
});
test('brand health: non-brand growth reads as new people finding you', () => {
  const Q = [q('acme', 100, 500, 1), q('hiking boots', 120, 4000, 5)], prevQ = [q('acme', 100, 500, 1), q('hiking boots', 60, 3000, 7)];
  const D = { site: 'acme.test', source: 'file', days: 10, Q, P: [pg('/a', 220, 4500, 4)], C: days(10, 22, 450), prevQ };
  const b = X.brand(CW.analyse(D, S0), D);
  assert.equal(b.brand, 100); assert.equal(b.nonBrand, 120); assert.near(b.change.nonBrand, 100, 1e-9); assert.near(b.change.brand, 0, 1e-9);
  assert.equal(b.tone, 'gain'); assert.ok(b.terms);
  const D2 = { ...D, prevQ: null }, b2 = X.brand(CW.analyse(D2, S0), D2);
  assert.equal(b2.prev, null); assert.equal(b2.change.nonBrand, null);
});
test('weekly: Monday-start weeks, partial weeks marked', () => {
  const w = X.weekly(days(10, 1, 10, '2026-06-03'));   // Wednesday 3 June to Friday 12 June
  assert.deep(w.map(x => [x.w, x.days, x.partial]), [['2026-06-01', 5, true], ['2026-06-08', 5, true]]);
  assert.equal(w[0].clicks, 5);
});
test('market gaps: countries and devices well below the site click rate, with untapped clicks a month', () => {
  const rows = [{ d: 'ind', clicks: 900, impr: 10000, pos: 8 }, { d: 'usa', clicks: 20, impr: 2000, pos: 15 }, { d: 'gbr', clicks: 85, impr: 1000, pos: 8 }, { d: 'xyz', clicks: 0, impr: 50, pos: 8 }];
  const g = X.segGaps(rows, X.countryName, 30);
  assert.deep(g.map(r => r.name), ['United States']);
  assert.near(g[0].avg, 1005 / 13050 * 100, 1e-9);
  assert.equal(g[0].untapped, Math.round(2000 * (g[0].avg - 1) / 100));
  assert.equal(g[0].why, 'You rank lower here than elsewhere');
  assert.equal(X.countryName('XYZ'), 'XYZ'); assert.equal(X.countryName('Germany'), 'Germany');
  assert.deep(X.segGaps([rows[0]], X.countryName, 30), [], 'one segment has nothing to compare with');
});
test('sample data: every module runs and the owner summary has wins, risks and decisions', () => {
  const D = W.CW_DEMO.build(), A = CW.analyse(D, { brand: ['trailcraft'] });
  const money = X.moneyRows(A, D, ['/gear/']);
  assert.ok(money[0].clicks > 0 && money[0].pages > 5);
  const dm = X.demand(A, D), br = X.brand(A, D), gp = X.gaps(A, D);
  assert.ok(dm.ready && dm.rising.length > 0, 'sample has growing topics');
  assert.ok(gp.hasCountries && gp.countries.length > 0, 'sample has a country gap');
  assert.ok(gp.queries.length > 0);
  const actions = [{ id: 'x', label: 'Almost page one', page: { path: '/gear/x' }, query: 'boots', lo: 10, hi: 30, money: true }];
  const S = X.summary(A, D, { money, demand: dm, brand: br, gaps: gp, actions });
  assert.ok(S.wins.length >= 1 && S.wins.length <= 3); assert.ok(S.risks.length >= 1 && S.risks.length <= 3); assert.equal(S.decisions.length, 3);
  assert.ok(/^Money page\./.test(S.decisions[0].text));
  const all = S.wins.concat(S.risks, S.decisions).map(x => x.text).join(' ');
  assert.ok(!/undefined|NaN|null/.test(all), all);
  const txt = X.summaryText(S, D.site);
  assert.ok(/Wins/.test(txt) && /Risks/.test(txt) && /Decisions/.test(txt) && /trailcraft\.co/.test(txt));
});
test('sample brand split by day adds up to the site totals', () => {
  const D = W.CW_DEMO.build(), A = CW.analyse(D, { brand: ['trailcraft'] });
  const r = W.CW_DEMO.brandDaily(D, A.isBrand);
  assert.equal(r.brand.length, D.C.length);
  r.brand.forEach((b, i) => { assert.equal(b.clicks + r.other[i].clicks, D.C[i].clicks); assert.ok(b.clicks >= 0 && r.other[i].clicks >= 0); });
});
test('last 7 days against the 7 before', () => {
  const C = days(7, 10, 100, '2026-06-01').concat(days(7, 12, 100, '2026-06-08'));
  const w = X.lastWeeks(C);
  assert.equal(w.cur.clicks, 84); assert.equal(w.prev.clicks, 70); assert.near(w.change.clicks, 20, 1e-9); assert.equal(w.end, '2026-06-14');
  assert.equal(X.lastWeeks(days(10, 1, 1)), null);
});
report('decide');
