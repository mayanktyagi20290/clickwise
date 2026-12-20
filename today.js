// Clickwise "Today's 5 actions" and the 14-day impact check. Pure functions: no DOM, no network, no storage.
// The list comes from the scored priorities (priority.js) the analysis already builds: only open items with
// clicks to gain or recover, so every row has a real estimate from the loaded Search Console data. Marking one
// done makes it a task (tasks.js) with today's date; the impact check compares the 14 days before that date with
// the days after it, for the page and, where Search Console can filter by both, for the page's search.
(function () {
  'use strict';
  const FX = window.CW_FIXES;
  const N = 5, DAYS = 14;
  const OPEN = ['planned', 'progress'];

  // The search an action is about: the subject itself, a search grouped into it, or the page's top search.
  function queryOf(g) {
    if (!g) return null;
    if (g.subject && g.subject.kind === 'query') return g.subject.label;
    const q = (g.items || []).find(x => x.subject && x.subject.kind === 'query');
    if (q) return q.subject.label;
    const top = g.primary && Array.isArray(g.primary.top) ? g.primary.top[0] : null;
    return top ? String(top) : null;
  }
  const gainable = g => g.impact && (g.impact.kind === 'growth' || (g.impact.kind === 'recovery' && g.impact.recoverable !== false)) && (g.impact.hi || 0) > 0;
  const isOpen = g => !g.task || OPEN.includes(g.task.status);

  // P: priorities from priority.js (already sorted by score). Returns up to five rows. isMoney (optional, from
  // decide.js matcher) puts actions on the owner's money pages first; score order is kept inside each group.
  function pick(P, n, isMoney) {
    if (!P || !Array.isArray(P.items)) return [];
    const open = P.items.filter(g => isOpen(g) && gainable(g));
    const D = window.CW_DECIDE, list = isMoney && D ? D.moneyFirst(open, isMoney) : open;
    return list.slice(0, n || N).map(g => ({
      id: g.id, g, page: g.page ? { url: g.page.url, path: g.page.path } : null, query: queryOf(g),
      fix: g.action || '', label: g.typeLabel || '', lo: Math.round(g.impact.lo || 0), hi: Math.round(g.impact.hi || 0),
      kind: g.impact.kind, priority: g.priority || null, score: g.score, money: !!(isMoney && D && isMoney(D.pageOf(g)))
    }));
  }

  // Windows for a change on `date`: the 14 days before it (ending no later than the last day with data) and up
  // to 14 days after it. The change day itself is left out of both.
  function windows(date, latest) {
    if (!FX.isDate(date) || !FX.isDate(latest)) return null;
    const bEnd = FX.add(date, -1) <= latest ? FX.add(date, -1) : latest;
    const aEnd = FX.add(date, DAYS) <= latest ? FX.add(date, DAYS) : latest;
    const aStart = FX.add(date, 1);
    const daysIn = aEnd >= aStart ? FX.diff(date, aEnd) : 0;
    return { before: { start: FX.add(bEnd, -(DAYS - 1)), end: bEnd }, after: daysIn ? { start: aStart, end: aEnd } : null, daysIn, ready: FX.add(date, DAYS) };
  }

  // rows: daily { d, clicks, impr, pos } covering both windows. Missing days count as zero (Search Console
  // leaves out days with no impressions). Clicks and impressions are compared as daily averages, so a partly
  // filled after window still compares fairly; CTR and position are ratios already.
  function compare(rows, w) {
    if (!w) return null;
    const B = FX.stats(FX.series(rows, w.before));
    if (!w.after) return { before: B, after: null, daysIn: 0, complete: false, change: null };
    const A = FX.stats(FX.series(rows, w.after));
    const pc = (a, b) => a ? (b - a) / a * 100 : null;
    return {
      before: B, after: A, daysIn: w.daysIn, complete: w.daysIn >= DAYS,
      change: {
        clicks: pc(B.perDay, A.perDay),
        impr: pc(B.impr / B.days, A.impr / A.days),
        ctr: B.impr && A.impr ? A.ctr - B.ctr : null,
        pos: B.pos != null && A.pos != null ? A.pos - B.pos : null   // negative is better
      }
    };
  }

  window.CW_TODAY = { N, DAYS, queryOf, pick, windows, compare };
})();
