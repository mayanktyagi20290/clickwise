// Tests for "Since your last visit", the drop alert and the weekly reminder (revisit.js),
// and the shareable Weekly owner summary link (sharelink.js).
'use strict';
const { load, test, assert, report } = require('./lib/harness');
const W = load(['engine.js', 'demo.js', 'fixes.js', 'tasks.js', 'today.js', 'decide.js', 'revisit.js', 'sharelink.js']);
const R = W.CW_REVISIT, SH = W.CW_SHARE, X = W.CW_DECIDE, CW = W.CW;
const days = (vals, start = '2026-11-01') => vals.map((c, k) => { const d = new Date(start + 'T00:00:00Z'); d.setUTCDate(d.getUTCDate() + k); return { d: d.toISOString().slice(0, 10), clicks: c, impr: c * 10, ctr: 10, pos: 5 }; });

test('weeks: last 7 days with data against the 7 before', () => {
  const w = R.weeks(days([...Array(7).fill(10), ...Array(7).fill(20)]));
  assert.equal(w.clicks, 140); assert.equal(w.prevClicks, 70); assert.near(w.change, 100, 1e-9);
  assert.equal(w.start, '2026-11-08'); assert.equal(w.end, '2026-11-14');
  assert.equal(R.weeks(days([1, 2, 3])), null, 'under 7 days: nothing');
  assert.equal(R.weeks(days(Array(9).fill(5))).prevClicks, undefined, 'no full week before: no change');
});
test('drop alert: only a clear fall on a week with enough clicks', () => {
  const d = R.drop(days([...Array(7).fill(100), ...Array(7).fill(70)]));
  assert.ok(d, 'a 30% fall is an alert'); assert.near(d.change, -30, 1e-9); assert.equal(d.lost, 210);
  assert.equal(R.drop(days([...Array(7).fill(100), ...Array(7).fill(90)])), null, '10% is not');
  assert.equal(R.drop(days([...Array(7).fill(5), ...Array(7).fill(1)])), null, 'tiny weeks are not');
});
test('remember: newer data moves the last snapshot to prev; the same data keeps the comparison', () => {
  const s1 = { v: 1, at: '2026-12-13', end: '2026-12-10', week: { start: '2026-12-04', end: '2026-12-10', clicks: 100, impr: 1000 }, actions: ['a', 'b'] };
  const s2 = { v: 1, at: '2026-12-20', end: '2026-12-17', week: { start: '2026-12-11', end: '2026-12-17', clicks: 80, impr: 900 }, actions: ['a', 'c', 'd'] };
  let st = R.remember({}, s1); assert.equal(st.prev, null); assert.equal(st.last.end, '2026-12-10');
  st = R.remember(st, s2); assert.equal(st.prev.end, '2026-12-10'); assert.equal(st.last.end, '2026-12-17');
  st = R.remember(st, { ...s2, at: '2026-12-21' }); assert.equal(st.prev.end, '2026-12-10', 'reload the same week: still compared with last week');
  st = R.remember(st, { ...s1, at: '2026-12-21' }); assert.equal(st.last.end, '2026-12-17', 'an older range chosen on purpose is not remembered as the latest');
  const x = R.since(st.prev, s2);
  assert.equal(x.newDays, 7); assert.equal(x.week.now, 80); assert.equal(x.week.then, 100); assert.near(x.week.change, -20, 1e-9);
  assert.equal(x.newActions, 2, 'c and d are new');
  assert.equal(R.since(null, s2), null, 'first visit: nothing');
  assert.equal(R.since({ ...s2 }, s2), null, 'no new data: nothing');
});
test('stored snapshots are checked again', () => {
  assert.equal(R.clean({ v: 1, at: 'yesterday' }), null);
  assert.equal(R.clean('x'), null);
  const c = R.clean({ v: 1, at: '2026-12-13', end: '<b>', week: { start: '2026-12-04', end: '2026-12-10', clicks: -5 }, actions: ['ok', 3, { a: 1 }] });
  assert.equal(c.end, null); assert.equal(c.week, null); assert.deep(c.actions, ['ok']);
});
test('snapshot keeps site totals and action ids only', () => {
  const D = CW_DEMO();
  const s = R.snapshot(D, ['x1', 'x2', 'x3', 'x4', 'x5', 'x6'], '2026-12-20');
  assert.deep(Object.keys(s).sort(), ['actions', 'at', 'end', 'v', 'week']);
  assert.equal(s.actions.length, 5); assert.equal(s.end, D.end); assert.ok(s.week.clicks > 0);
});
test('weekly reminder: every Monday at 9:00, links back to the app', () => {
  const t = R.ics({ url: 'https://mayanktyagi20290.github.io/clickwise/app.html', site: 'acme.test', now: new Date(2026, 11, 20, 15, 0) });
  assert.ok(/DTSTART:20261221T090000\r\n/.test(t), 'next Monday after Sunday 20 Dec');
  assert.ok(/RRULE:FREQ=WEEKLY;BYDAY=MO/.test(t) && /URL:https:\/\/mayanktyagi20290\.github\.io\/clickwise\/app\.html/.test(t));
  assert.ok(/SUMMARY:Clickwise: weekly search check for acme.test/.test(t));
  assert.ok(t.startsWith('BEGIN:VCALENDAR\r\n') && t.endsWith('END:VCALENDAR\r\n'));
  assert.equal(R.nextMonday(new Date(2026, 11, 21, 8)).getDate(), 28, 'on a Monday the reminder starts the Monday after');
  let threw = false; try { R.ics({ url: 'javascript:alert(1)', site: 'x' }); } catch (e) { threw = true; } assert.ok(threw, 'only a web address');
});

function CW_DEMO() { return W.CW_DEMO.build(); }

test('share link: the summary round-trips, including non-English text', () => {
  const D = CW_DEMO(), A = CW.analyse(D, { brand: ['trailcraft'] });
  const S = X.summary(A, D, { demand: X.demand(A, D), brand: X.brand(A, D), gaps: X.gaps(A, D) });
  const p = SH.payload(S, D, '2026-12-20');
  assert.equal(p.site, D.site); assert.ok(p.sample, 'sample data is marked'); assert.ok(p.week && p.week.clicks > 0);
  const u = SH.url('https://x.github.io/clickwise/app.html?demo#overview', p);
  assert.ok(u.startsWith('https://x.github.io/clickwise/share.html#s='), u.slice(0, 60));
  const back = SH.read(u.slice(u.indexOf('#')));
  assert.deep(back, p);
  const hi = SH.decode(SH.encode({ v: 1, site: 'उदाहरण.in', wins: ['क्लिक 20% बढ़े — “जूते”'], risks: [], decisions: [] }));
  assert.equal(hi.site, 'उदाहरण.in'); assert.equal(hi.wins[0], 'क्लिक 20% बढ़े — “जूते”');
});
test('share link: a cut, changed or hostile link opens nothing unsafe', () => {
  const s = SH.encode({ v: 1, site: 'acme.test', wins: ['a'], risks: [], decisions: [] });
  assert.equal(SH.decode(s.slice(0, s.length - 5)), null, 'cut off');
  assert.equal(SH.decode('!!!'), null); assert.equal(SH.read('#nothing'), null);
  const p = SH.decode(SH.encode({ v: 1, site: 'acme.test', wins: ['x'.repeat(5000), 'b', 'c', 'd', 5], risks: 'nope', decisions: [{ text: 'from object' }], start: '2026-13-99' }));
  assert.equal(p.wins.length, 3); assert.equal(p.wins[0].length, SH.LIM.text); assert.deep(p.risks, []); assert.deep(p.decisions, ['from object']); assert.equal(p.start, null);
  assert.equal(SH.decode(SH.encode({ v: 1, site: 'a', wins: [] }).replace(/^/, '')).site, 'a');
  let threw = false; try { SH.encode({ v: 2, site: 'a' }); } catch (e) { threw = true; } assert.ok(threw, 'unknown version refused');
});

test('owner summary fills 3 wins, 3 risks and 3 decisions when the sample data has them', () => {
  const D = CW_DEMO(); D.prevStart = '2026-06-21'; D.prevEnd = '2026-09-18';
  const A = CW.analyse(D, { brand: ['trailcraft'] });
  const S = X.summary(A, D, { demand: X.demand(A, D), brand: X.brand(A, D), gaps: X.gaps(A, D) });
  assert.equal(S.wins.length, 3, 'wins'); assert.equal(S.risks.length, 3, 'risks'); assert.equal(S.decisions.length, 3, 'decisions');
  assert.ok(new Set(S.wins.concat(S.risks, S.decisions).map(x => x.text)).size === 9, 'no line repeated');
});

report('revisit');
