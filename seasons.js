// Clickwise seasonal planner (#seasonal). Pure functions: no DOM, no network, no storage.
// From up to 16 months of Search Console data in calendar months, finds pages and searches with a yearly peak:
// impressions well above their usual month for a run of months that then fall back. Says when the season starts,
// when it peaked, and the date to update the page by (the start of the month before the season starts), upcoming
// first. With less than 12 months of data it says so: a peak seen once is not yet a yearly pattern.
(function () {
  'use strict';
  const DAY = 864e5, MON = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
  const base = u => String(u || '').replace(/[?#].*$/, '');
  const pathOf = u => { try { return new URL(u).pathname || '/'; } catch (e) { return base(u).replace(/^https?:\/\/[^/]+/i, '') || '/'; } };
  const ms = s => Date.parse(s + 'T00:00:00Z'), ds = t => new Date(t).toISOString().slice(0, 10);
  const dim = (y, m) => new Date(Date.UTC(y, m + 1, 0)).getUTCDate(); // days in month m (0-based)
  const first = (y, m) => ds(Date.UTC(y, m, 1));
  const median = a => { const s = a.slice().sort((x, y) => x - y), n = s.length >> 1; return s.length ? (s.length % 2 ? s[n] : (s[n - 1] + s[n]) / 2) : 0; };
  const monLabel = m => MON[+m.slice(5, 7) - 1] + ' ' + m.slice(0, 4);
  const fmtD = s => { const d = new Date(ms(s)); return d.getUTCDate() + ' ' + MON[d.getUTCMonth()].slice(0, 3) + ' ' + d.getUTCFullYear(); };
  const MIN_DAYS = 7, MIN_RATIO = 1.6, IN_SEASON = 1.3, MIN_IMPR = 150;

  // calendar months from earliest to latest (both YYYY-MM-DD), partial ends kept with their day count
  function months(latest, earliest) {
    const out = [], a = new Date(ms(earliest)), b = new Date(ms(latest));
    for (let y = a.getUTCFullYear(), m = a.getUTCMonth(); y < b.getUTCFullYear() || (y === b.getUTCFullYear() && m <= b.getUTCMonth()); m === 11 ? (y++, m = 0) : m++) {
      const s = first(y, m) < earliest ? earliest : first(y, m), e0 = ds(Date.UTC(y, m, dim(y, m))), e = e0 > latest ? latest : e0;
      const days = Math.round((ms(e) - ms(s)) / DAY) + 1;
      if (days >= MIN_DAYS) out.push({ m: s.slice(0, 7), s, e, days, full: days === dim(y, m) });
    }
    return out;
  }

  // periods: months() entries with rows [{ p or q, clicks, impr }] and trunc (hit the row limit). opt: latest,
  // dim ('page' | 'query'), isBrand, pageOf(q) → { p, path }, minImpr, minRatio.
  function detect(periods, opt) {
    opt = opt || {};
    const isQ = opt.dim === 'query', isBrand = opt.isBrand || (() => false);
    const minImpr = opt.minImpr != null ? opt.minImpr : MIN_IMPR, minRatio = opt.minRatio || MIN_RATIO;
    // months with any data at all (a young property has empty months at the start)
    const P = (periods || []).filter(p => p && p.rows && p.rows.length);
    const latest = opt.latest || (P.length ? P[P.length - 1].e : null);
    const res = { ready: true, months: P.length, first: P.length ? P[0].m : null, last: P.length ? P[P.length - 1].m : null, fullYear: P.length >= 12, items: [] };
    if (P.length < 6) { res.ready = false; return res; }
    const maps = P.map(p => { const m = new Map(); p.rows.forEach(r => { const k = isQ ? String(r.q || r.k || '') : base(r.p || r.k); if (!k || (isQ && isBrand(k))) return; const o = m.get(k) || { clicks: 0, impr: 0 }; o.clicks += +r.clicks || 0; o.impr += +r.impr || 0; m.set(k, o); }); return m; });
    const keys = new Set(); maps.forEach(m => m.forEach((o, k) => keys.add(k)));
    const n = P.length, scale = P.map(p => 30.4 / p.days);
    const lastT = ms(latest), calOf = i => +P[i].m.slice(5, 7) - 1;
    keys.forEach(k => {
      const v = [], c = [];
      maps.forEach((m, i) => { const o = m.get(k); if (o) { v.push(o.impr * scale[i]); c.push(o.clicks * scale[i]); } else if (P[i].trunc) { v.push(null); c.push(null); } else { v.push(0); c.push(0); } });
      const known = v.filter(x => x != null); if (known.length < 6) return;
      let pk = -1; v.forEach((x, i) => { if (x != null && (pk < 0 || x > v[pk])) pk = i; });
      const usual = Math.max(median(known), v[pk] * 0.05), ratio = v[pk] / usual;
      if (v[pk] < minImpr || ratio < minRatio) return;
      // the run of in-season months around the peak
      const hi = i => v[i] != null && v[i] >= usual * IN_SEASON;
      let a = pk, b = pk; while (a > 0 && hi(a - 1)) a--; while (b < n - 1 && hi(b + 1)) b++;
      if (b - a + 1 > 6) return; // half the year or more is not a season
      // the same calendar months (±1) in the other year: high again = seen twice; there and low = a one-off spike
      const twin = [];
      for (let i = 0; i < n; i++) if (Math.abs(i - pk) >= 10 && v[i] != null && [-1, 0, 1].includes(((calOf(i) - calOf(pk)) % 12 + 18) % 12 - 6)) twin.push(i);
      const again = twin.some(i => v[i] >= usual * IN_SEASON);
      if (twin.length && !again && twin.some(i => Math.abs(i - pk) % 12 === 0)) return;
      // a peak must fall back after it, or have happened before: otherwise it is a rise, not a season
      if (b === n - 1 && !again) return;
      const sCal = calOf(a), eCal = calOf(b), pCal = calOf(pk);
      // next season start after the last day of data, and whether we are in season now
      const ly = new Date(lastT).getUTCFullYear(), lm = new Date(lastT).getUTCMonth();
      const inCal = m => sCal <= eCal ? m >= sCal && m <= eCal : m >= sCal || m <= eCal;
      const inSeason = inCal(lm);
      let ny = ly; if (sCal <= lm) ny++;
      const nextStart = first(ny, sCal), pyear = ny + (pCal < sCal ? 1 : 0);
      const ub = new Date(Date.UTC(ny, sCal - 1, 1)), updateBy = ds(ub);
      const days = Math.round((ms(updateBy) - lastT) / DAY);
      const status = inSeason ? 'in' : days <= 0 ? 'now' : days <= 60 ? 'soon' : 'later';
      const baseC = median(c.filter(x => x != null)), extra = c.slice(a, b + 1).reduce((s, x) => s + Math.max(0, (x || 0) - baseC), 0);
      const label = sCal === eCal ? MON[sCal] : MON[sCal] + ' to ' + MON[eCal];
      const peakM = P[pk].m;
      const conf = again ? 'High' : res.fullYear ? 'Medium' : 'Low';
      let say;
      if (inSeason) say = `In season now (${label}). It peaked in ${monLabel(peakM)} at ${ratio.toFixed(1)}× its usual impressions. Keep it fresh now and update it again by ${fmtD(updateBy)} for next year.`;
      else say = `Peaked in ${monLabel(peakM)} at ${ratio.toFixed(1)}× its usual impressions${a < pk ? `, climbing from ${MON[sCal]}` : ''}. Update it by ${fmtD(updateBy)}, before ${MON[sCal]} ${ny}${pCal !== sCal ? ` and the ${MON[pCal]} ${pyear} peak` : ''}.`;
      const row = { k, kind: isQ ? 'query' : 'page', ratio, peakM, peakLabel: monLabel(peakM), season: label, sCal, eCal, pCal, nextStart, updateBy, updateLabel: fmtD(updateBy), days, status, inSeason, seen: again ? 'twice' : 'once', conf, say, usual, peak: v[pk], extra, series: P.map((p, i) => ({ m: p.m, impr: v[i], clicks: c[i], partial: !p.full })), a, b, pk };
      if (isQ) { row.q = k; const pg = opt.pageOf && opt.pageOf(k); row.p = pg ? pg.p : null; row.path = pg ? pg.path : ''; } else { row.p = k; row.path = pathOf(k); }
      res.items.push(row);
    });
    const ord = { in: 0, now: 1, soon: 2, later: 3 };
    res.items.sort((x, y) => ord[x.status] - ord[y.status] || (x.status === 'in' ? y.peak - x.peak : x.days - y.days) || y.extra - x.extra);
    return res;
  }

  window.CW_SEASONS = { months, detect, monLabel, fmtD, MON };
})();
