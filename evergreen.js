// Clickwise evergreen pages and traffic risk (#evergreen). Pure functions: no DOM, no network, no storage.
// Evergreen = clicks in every one of the last full months (6 to 12) with a low coefficient of variation
// (standard deviation / mean of clicks per day). Risk = share of page clicks held by the top pages.
(function () {
  'use strict';
  const DAY = 864e5, MIN_MONTHS = 6, MAX_CV = 0.35, MIN_AVG = 10;
  const base = u => String(u || '').replace(/[?#].*$/, '');
  const pathOf = u => { try { return new URL(u).pathname || '/'; } catch (e) { return base(u).replace(/^https?:\/\/[^/]+/i, '') || '/'; } };
  const span = p => Math.round((Date.parse(p.e) - Date.parse(p.s)) / DAY) + 1;
  const full = p => p.s.slice(8) === '01' && new Date(Date.parse(p.e) + DAY).getUTCDate() === 1;
  const sum = l => l.reduce((a, b) => a + b, 0);

  // periods: calendar months, oldest first, each { s, e, rows: [{ p, clicks }] }
  function detect(periods, opt) {
    opt = opt || {};
    const maxCv = opt.maxCv != null ? opt.maxCv : MAX_CV, minAvg = opt.minAvg != null ? opt.minAvg : MIN_AVG;
    const P = (periods || []).filter(full).slice(-12);
    if (P.length < MIN_MONTHS) return { ready: false, months: P.length, pages: [] };
    const maps = P.map(p => { const m = new Map(); (p.rows || []).forEach(r => { const k = base(r.p); if (k) m.set(k, (m.get(k) || 0) + (+r.clicks || 0)); }); return m; });
    const pages = [];
    maps[maps.length - 1].forEach((v, k) => {
      const c = maps.map(m => m.get(k) || 0); if (c.some(x => !x)) return;
      const day = c.map((x, i) => x / span(P[i])), mean = sum(day) / day.length;
      const cv = Math.sqrt(sum(day.map(x => (x - mean) ** 2)) / day.length) / mean, avg = mean * 30;
      if (avg < minAvg || cv > maxCv) return;
      const first = sum(day.slice(0, 3)), last = sum(day.slice(-3)), change = (last - first) / first * 100;
      const path = pathOf(k), year = (path.match(/(?:^|[^\d])(20\d{2})(?!\d)/) || [])[1];
      const fix = year ? `The address says ${year}. Keep the title year-free or current; if you move it to a year-free address, 301 the old one.`
        : change <= -15 ? 'Slipping: refresh facts and examples now.' : 'Keep it: update on a fixed schedule and link to newer pages from it.';
      pages.push({ p: k, path, series: c, avg, cv, change, year: year || '', fix });
    });
    pages.sort((a, b) => b.avg - a.avg);
    return { ready: true, months: P.length, from: P[0].s, to: P[P.length - 1].e, pages };
  }

  // rows: [{ p, clicks }] for the loaded period. Over 40% on the top 10 pages or the top 1% is called high.
  function concentration(rows) {
    const m = new Map(); (rows || []).forEach(r => { const k = base(r.p); if (k) m.set(k, (m.get(k) || 0) + (+r.clicks || 0)); });
    const v = [...m.values()].filter(x => x > 0).sort((a, b) => b - a), total = sum(v);
    if (!total) return null;
    const share = n => sum(v.slice(0, n)) / total * 100, one = Math.max(1, Math.ceil(m.size * 0.01));
    const top10 = share(10), top1 = share(one);
    // with few pages the top 10 is most of the site, so the verdict then rests on the top 1%
    const worst = v.length > 50 ? Math.max(top10, top1) : top1;
    return { pages: m.size, clicked: v.length, top10, top1, onePct: one, level: worst > 40 ? 'high' : worst > 30 ? 'medium' : 'low' };
  }
  window.CW_EVERGREEN = { detect, concentration };
})();
