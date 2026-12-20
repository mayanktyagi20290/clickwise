// Clickwise AI Overview impact detector. Pure functions: no DOM, no network, no storage.
// Finds searches whose impressions held or grew and whose average position held, but whose CTR fell sharply
// against the previous period. Rank and demand did not change, so something on the results page is likely taking
// the click: often an AI Overview, sometimes another answer, new ads or a competitor's rich result.
// Search Console does not report AI Overviews, so every result here is a likely sign, never proof.
(function () {
  'use strict';
  const CW = window.CW;
  const pathOf = u => CW && CW.pathOf ? CW.pathOf(u) : String(u).replace(/^https?:\/\/[^/]+/i, '') || '/';
  const QUESTION = /^(who|what|when|where|why|how|which|can|could|does|do|did|is|are|was|were|should|will|would)\b/i;
  // minPrevImpr / minPrevClicks: enough data before for a CTR drop to mean something.
  // imprHold: impressions now at least 90% of before (scaled to equal days). posTol: rank no more than 1.5 places worse.
  // ctrDrop: CTR now at least 30% below before, and at least minPts percentage points.
  const DEF = { minPrevImpr: 100, minPrevClicks: 5, imprHold: 0.9, posTol: 1.5, maxPos: 10, ctrDrop: 0.3, minPts: 0.3 };

  function scaleOf(A, D) {
    const cur = (A && A.days) || D.days || 0, prev = D.prevDays || (D.prevC && D.prevC.length) || cur;
    return cur && prev ? cur / prev : 1;
  }
  // the page with most of each search's impressions (query-page rows come from a Search Console connection)
  function landing(D, A) {
    const by = new Map();
    (D.QP || []).forEach(r => {
      if (A && A.isExcluded && A.isExcluded(r.p)) return;
      const o = by.get(r.q) || { tot: 0, best: null };
      o.tot += r.impr || 0; if (!o.best || r.impr > o.best.impr) o.best = r; by.set(r.q, o);
    });
    const m = new Map();
    by.forEach((o, q) => { if (o.best) m.set(q, { url: o.best.p, path: pathOf(o.best.p), share: o.tot ? o.best.impr / o.tot * 100 : null }); });
    return m;
  }

  function fixFor(r) {
    const where = r.page ? r.page.path : 'the page that ranks for it';
    return r.question
      ? `Put a 40–60 word direct answer to “${r.q}” at the top of ${where}, add an FAQ block for the follow-up questions, and use headings that match how people ask. Give a reason to click for the full detail.`
      : `Open ${where} with a short answer-first summary for “${r.q}”, use clear headings for what people search, and add what an AI summary cannot give (your own data, prices, comparisons, photos) so people still click.`;
  }

  // A: analysis (Q rows, isBrand, days). D: data with prevQ (previous period) and optional QP.
  function detect(A, D, opts) {
    const o = { ...DEF, ...(opts || {}) };
    D = D || (A && A.data) || {};
    if (!D.prevQ || !D.prevQ.length) return { ready: false, reason: 'Load a comparison period to see which searches lost clicks while keeping their rank.' };
    const isBrand = (A && A.isBrand) || (() => false), f = scaleOf(A, D), days = (A && A.days) || D.days || 90;
    const prev = new Map(D.prevQ.map(r => [r.q, r])), land = landing(D, A);
    const rows = [];
    ((A && A.Q) || D.Q || []).forEach(r => {
      if (r.brand || isBrand(r.q)) return;
      const p = prev.get(r.q);
      if (!p || !p.impr || !r.impr || r.pos == null || p.pos == null) return;
      const pImpr = p.impr * f, pClicks = p.clicks * f;
      if (pImpr < o.minPrevImpr || pClicks < o.minPrevClicks) return;
      if (r.impr < pImpr * o.imprHold) return;                       // demand fell: not this signal
      if (r.pos > o.maxPos || r.pos - p.pos > o.posTol) return;        // rank fell: a ranking problem instead
      const ctr = r.clicks / r.impr * 100, pCtr = p.clicks / p.impr * 100;
      const pts = pCtr - ctr, rel = pCtr ? pts / pCtr : 0;
      if (rel < o.ctrDrop || pts < o.minPts) return;
      const lost = Math.round(r.impr * pts / 100 * 30 / Math.max(1, days));
      if (lost < 1) return;
      const page = land.get(r.q) || null;
      const row = { q: r.q, page, impr: r.impr, pImpr: Math.round(pImpr), clicks: r.clicks, pClicks: Math.round(pClicks), ctr, pCtr, pos: r.pos, pPos: p.pos,
        pts, drop: rel * 100, lost, question: QUESTION.test(r.q), strength: rel >= 0.5 && r.impr >= pImpr ? 'strong' : 'likely' };
      row.fix = fixFor(row);
      rows.push(row);
    });
    rows.sort((a, b) => b.lost - a.lost || b.impr - a.impr);
    // pages to rework, by clicks a month likely lost across their searches
    const pm = new Map();
    rows.forEach(r => {
      const k = r.page ? r.page.url : null; if (!k) return;
      const g = pm.get(k) || { page: r.page, lost: 0, n: 0, questions: 0, q: [] };
      g.lost += r.lost; g.n++; if (r.question) g.questions++; g.q.push(r.q); pm.set(k, g);
    });
    const pages = [...pm.values()].sort((a, b) => b.lost - a.lost);
    return { ready: true, rows, pages, lost: rows.reduce((s, r) => s + r.lost, 0), days, hasPages: !!(D.QP && D.QP.length), capped: !!(D.prevRowCap && D.prevQ.length >= D.prevRowCap) };
  }

  window.CW_AIO = { DEF, QUESTION, detect, fixFor, landing };
})();
