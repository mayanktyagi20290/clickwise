// Clickwise searches with a year (#years). Pure functions: no DOM, no network, no storage.
// Finds non-brand searches that name a year, groups them by year, flags pages where people search a newer year
// than the one in the page's address, and lists next year's searches with their growth against the previous
// period. Search Console data only: page titles are not in it, so only the address is compared.
(function () {
  'use strict';
  const base = u => String(u || '').replace(/[?#].*$/, '');
  const pathOf = u => { try { return new URL(u).pathname || '/'; } catch (e) { return base(u).replace(/^https?:\/\/[^/]+/i, '') || '/'; } };
  const YR = /(?:^|[^\d])(20\d{2})(?!\d)/g;
  // years named in a text, within a sensible range around the data's year
  function yearsIn(s, now) {
    const out = []; let m; YR.lastIndex = 0;
    while ((m = YR.exec(String(s || '')))) { const y = +m[1]; if (y >= now - 10 && y <= now + 3) out.push(y); }
    return out;
  }
  const yearOf = (s, now) => { const y = yearsIn(s, now); return y.length ? Math.max(...y) : null; };
  function dataYear(D) {
    const e = D && D.end && /^\d{4}/.test(D.end) ? +String(D.end).slice(0, 4) : new Date().getFullYear();
    return e;
  }

  // A: engine analysis, D: data. opt.now overrides the current year (tests).
  function detect(A, D, opt) {
    opt = opt || {};
    const now = opt.now || dataYear(D), next = now + 1;
    const isBrand = (A && A.isBrand) || (() => false);
    const cur = (A && A.days) || D.days || 0, prevD = D.prevDays || (D.prevC && D.prevC.length) || cur;
    const f = cur && prevD ? cur / prevD : 1;
    const prevMap = new Map((D.prevQ || []).map(r => [r.q, r]));
    // top page per search, with the same page counted once whatever its #anchor or ?parameters
    const pageOf = new Map();
    (D.QP || []).forEach(r => {
      if (!r || !r.q) return;
      const m = pageOf.get(r.q) || new Map(), u = base(r.p); m.set(u, (m.get(u) || 0) + (r.impr || 0)); pageOf.set(r.q, m);
    });
    const topPage = q => { const m = pageOf.get(q); if (!m) return null; let b = null; m.forEach((im, u) => { if (!b || im > b.impr) b = { p: u, impr: im }; }); return b ? { p: b.p, path: pathOf(b.p) } : null; };
    const rows = [];
    ((A && A.Q) || D.Q || []).forEach(r => {
      if (!r || !r.q || isBrand(r.q)) return;
      const y = yearOf(r.q, now); if (!y) return;
      const pv = prevMap.get(r.q);
      const pImpr = pv ? pv.impr * f : 0, pClicks = pv ? pv.clicks * f : 0;
      const page = topPage(r.q);
      rows.push({ q: r.q, year: y, clicks: r.clicks, impr: r.impr, ctr: r.ctr, pos: r.pos, pImpr, pClicks, change: pImpr ? (r.impr - pImpr) / pImpr * 100 : null, page, pageYear: page ? yearOf(page.path, now) : null, p: page ? page.p : null, path: page ? page.path : '' });
    });
    if (!rows.length) return { ready: true, now, next, rows, years: [], pages: [], upcoming: [], totals: { n: 0, clicks: 0, impr: 0 } };
    // by year
    const by = new Map();
    rows.forEach(r => { const o = by.get(r.year) || { year: r.year, n: 0, clicks: 0, impr: 0, posW: 0, pImpr: 0, rows: [] }; o.n++; o.clicks += r.clicks; o.impr += r.impr; o.posW += r.pos * r.impr; o.pImpr += r.pImpr; o.rows.push(r); by.set(r.year, o); });
    const years = [...by.values()].map(o => ({ year: o.year, n: o.n, clicks: o.clicks, impr: o.impr, ctr: o.impr ? o.clicks / o.impr * 100 : 0, pos: o.impr ? o.posW / o.impr : 0, pImpr: o.pImpr, change: o.pImpr ? (o.impr - o.pImpr) / o.pImpr * 100 : null, when: o.year > now ? 'next' : o.year === now ? 'this' : 'past', rows: o.rows.sort((a, b) => b.impr - a.impr) }))
      .sort((a, b) => b.year - a.year);
    // pages: the newest year people search on each page, against the year in its address
    const pm = new Map();
    rows.filter(r => r.page).forEach(r => { const o = pm.get(r.p) || { p: r.p, path: r.path, pageYear: r.pageYear, rows: [] }; o.rows.push(r); pm.set(r.p, o); });
    const pages = [];
    pm.forEach(o => {
      const newest = Math.max(...o.rows.filter(r => r.impr >= 20).map(r => r.year).concat([0]));
      if (!newest) return;
      const newer = o.rows.filter(r => r.year === newest), nImpr = newer.reduce((s, r) => s + r.impr, 0), nClicks = newer.reduce((s, r) => s + r.clicks, 0);
      const pImpr = newer.reduce((s, r) => s + r.pImpr, 0);
      let kind = null, fix, why;
      if (o.pageYear && newest > o.pageYear) {
        kind = 'outdated';
        why = `People search for ${newest}, but the page address says ${o.pageYear}.`;
        fix = `Update the title, H1, meta description and content to ${newest} (or drop the year to make it evergreen). Keep the address, or 301 it if you change it.`;
      } else if (!o.pageYear && newest > now) {
        kind = 'early';
        why = `${newest} searches already land on this page, before the year starts.`;
        fix = `Check that the title and H1 say ${newest}. Add ${newest} details as soon as they are confirmed, or keep it evergreen with a "last updated" line.`;
      }
      if (!kind) return;
      pages.push({ p: o.p, path: o.path, pageYear: o.pageYear, year: newest, kind, why, fix, impr: nImpr, clicks: nClicks, pImpr, change: pImpr ? (nImpr - pImpr) / pImpr * 100 : null, q: newer.sort((a, b) => b.impr - a.impr)[0].q, queries: newer.map(r => r.q) });
    });
    pages.sort((a, b) => (a.kind === b.kind ? 0 : a.kind === 'outdated' ? -1 : 1) || b.impr - a.impr);
    const upcoming = rows.filter(r => r.year > now).sort((a, b) => (b.impr - b.pImpr) - (a.impr - a.pImpr));
    const totals = { n: rows.length, clicks: rows.reduce((s, r) => s + r.clicks, 0), impr: rows.reduce((s, r) => s + r.impr, 0) };
    return { ready: true, now, next, rows, years, pages, upcoming, totals };
  }
  window.CW_YEARS = { detect, yearsIn, yearOf };
})();
