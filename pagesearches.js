// Clickwise new and lost searches per page (#page-searches). Pure functions.
(function () {
  'use strict';
  const DAY = 864e5;
  const add = (s, n) => new Date(Date.parse(s + 'T00:00:00Z') + n * DAY).toISOString().slice(0, 10);
  // the last `days` days ending on `latest`, and the same number of days before them
  const ranges = (latest, days) => [{ s: add(latest, -(2 * days - 1)), e: add(latest, -days) }, { s: add(latest, -(days - 1)), e: latest }];
  function index(period) {
    const m = new Map();
    ((period && period.rows) || []).forEach(r => { const q = String(r.q || r.k || ''); if (!q) return; const o = m.get(q) || { clicks: 0, impr: 0, posW: 0 }; o.clicks += +r.clicks || 0; o.impr += +r.impr || 0; o.posW += (+r.pos || 0) * (+r.impr || 0); m.set(q, o); });
    return m;
  }
  // new = shows now, not before; lost = the reverse; dropped = in both, with fewer clicks or a position 1+ worse
  function compare(before, now) {
    const a = index(before), b = index(now), fresh = [], lost = [], dropped = [];
    const row = (q, x, y) => ({ q, clicks0: x ? x.clicks : 0, clicks: y ? y.clicks : 0, impr0: x ? x.impr : 0, impr: y ? y.impr : 0, pos0: x && x.impr ? x.posW / x.impr : null, pos: y && y.impr ? y.posW / y.impr : null });
    new Set([...a.keys(), ...b.keys()]).forEach(q => {
      const x = a.get(q), y = b.get(q), r = row(q, x, y);
      if (!x) { if (!(before && before.trunc)) fresh.push(r); }
      else if (!y) { if (!(now && now.trunc)) lost.push(r); }
      else if (r.clicks < r.clicks0 || (r.pos != null && r.pos0 != null && r.pos - r.pos0 >= 1)) dropped.push(r);
    });
    fresh.sort((x, y) => y.impr - x.impr); lost.sort((x, y) => y.impr0 - x.impr0);
    dropped.sort((x, y) => (y.clicks0 - y.clicks) - (x.clicks0 - x.clicks) || y.impr0 - x.impr0);
    return { fresh, lost, dropped, trunc: !!((before && before.trunc) || (now && now.trunc)) };
  }
  window.CW_PAGESEARCH = { ranges, compare };
})();
