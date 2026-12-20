// Tests for Today's 5 actions and the 14-day impact check (today.js).
'use strict';
const { load, test, assert, report } = require('./lib/harness');
const W = load(['engine.js', 'fixes.js', 'tasks.js', 'today.js']);
const T = W.CW_TODAY, FX = W.CW_FIXES, TK = W.CW_TASKS;

const item = (id, o = {}) => ({ id, score: 50, typeLabel: 'Almost page one', action: 'Do it', priority: 'P1', subject: { kind: 'query', label: 'q ' + id },
  page: { url: 'https://site.test/' + id, path: '/' + id }, items: [], primary: {}, impact: { kind: 'growth', lo: 10, hi: 20 }, task: null, ...o });

test('pick: open items with clicks to gain, at most five, in score order', () => {
  const P = { items: [
    item('a'), item('b', { task: { status: 'implemented' } }), item('c', { impact: { kind: 'none', lo: 0, hi: 0 } }),
    item('d', { impact: { kind: 'recovery', recoverable: false, lo: 0, hi: 30 } }), item('e', { task: { status: 'progress' } }),
    item('f'), item('g'), item('h'), item('i')] };
  const r = T.pick(P);
  assert.deep(r.map(x => x.id), ['a', 'e', 'f', 'g', 'h']);
  assert.equal(r[0].query, 'q a'); assert.equal(r[0].page.path, '/a'); assert.equal(r[0].hi, 20);
  assert.equal(T.pick(null).length, 0);
});
test('queryOf: subject, grouped search, then the page\'s top search', () => {
  assert.equal(T.queryOf(item('x')), 'q x');
  const pg = { subject: { kind: 'page', label: '/p' }, items: [{ subject: { kind: 'query', label: 'grouped' } }], primary: { top: ['top'] } };
  assert.equal(T.queryOf(pg), 'grouped');
  assert.equal(T.queryOf({ ...pg, items: [] }), 'top');
  assert.equal(T.queryOf({ ...pg, items: [], primary: {} }), null);
});
test('windows: 14 days before, after fills up to the last day with data', () => {
  const w = T.windows('2026-06-15', '2026-06-20');
  assert.deep(w.before, { start: '2026-06-01', end: '2026-06-14' });
  assert.deep(w.after, { start: '2026-06-16', end: '2026-06-20' }); assert.equal(w.daysIn, 5);
  const full = T.windows('2026-06-15', '2026-08-01'); assert.equal(full.daysIn, 14); assert.equal(full.after.end, '2026-06-29');
  const early = T.windows('2026-06-15', '2026-06-12');
  assert.equal(early.after, null); assert.equal(early.before.end, '2026-06-12', 'before ends at the last day with data');
});
test('compare: daily averages, CTR points and position change', () => {
  const rows = [];
  for (let i = 1; i <= 14; i++) rows.push({ d: FX.add('2026-06-15', -i), clicks: 10, impr: 200, pos: 8 });
  for (let i = 1; i <= 7; i++) rows.push({ d: FX.add('2026-06-15', i), clicks: 20, impr: 250, pos: 5 });
  const c = T.compare(rows, T.windows('2026-06-15', '2026-06-22'));
  assert.equal(c.before.clicks, 140); assert.equal(c.after.clicks, 140); assert.equal(c.daysIn, 7); assert.equal(c.complete, false);
  assert.near(c.change.clicks, 100, 1e-9); assert.near(c.change.impr, 25, 1e-9);
  assert.near(c.change.ctr, 3, 1e-9); assert.near(c.change.pos, -3, 1e-9);
});
test('tasks keep the search and where Done came from', () => {
  const t = TK.normalise({ id: 'x', title: 't', query: 'best boots', via: 'today' });
  assert.equal(t.query, 'best boots'); assert.equal(t.via, 'today');
  assert.equal(TK.normalise({ id: 'y', title: 't', via: 'other' }).via, null);
});
report('today');
