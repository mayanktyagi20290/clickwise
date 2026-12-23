// Clickwise page plan (#page-plan). Pure functions: one verdict per page from the loaded Search Console rows.
(function () {
  'use strict';
  const base = u => String(u || '').replace(/[?#].*$/, '');
  const pathOf = u => { try { return new URL(u).pathname || '/'; } catch (e) { return base(u) || '/'; } };
  const NOTE = {
    protect: 'Top 10% by clicks. Keep it fresh and link from it.',
    title: 'On page one but few people click. Rewrite the title and meta description.',
    update: 'Close to ranking well. Refresh the content and add internal links.',
    merge: 'Its top search also lands on a stronger page. Merge and 301, or retarget it.',
    review: 'No clicks and little visibility. Check analytics and backlinks before removing.',
    keep: 'Nothing urgent.'
  };
  // pages: [{ p, clicks, impr, pos }], qp: [{ q, p, clicks, impr }]
  function plan(pages, qp) {
    const m = new Map();
    (pages || []).forEach(r => { const k = base(r.p); if (!k) return; const o = m.get(k) || { p: k, clicks: 0, impr: 0, posW: 0, qs: new Map() }; o.clicks += +r.clicks || 0; o.impr += +r.impr || 0; o.posW += (+r.pos || 0) * (+r.impr || 0); m.set(k, o); });
    const owner = new Map();
    (qp || []).forEach(r => { const o = m.get(base(r.p)); if (!o || !r.q) return; o.qs.set(r.q, (o.qs.get(r.q) || 0) + (+r.impr || 0)); });
    m.forEach(o => o.qs.forEach((im, q) => { const b = owner.get(q); if (!b || o.clicks > b.clicks) owner.set(q, o); }));
    const all = [...m.values()], clicks = all.map(o => o.clicks).filter(v => v > 0).sort((a, b) => b - a);
    const topCut = clicks.length ? clicks[Math.max(0, Math.ceil(clicks.length * 0.1) - 1)] : Infinity;
    const imprs = all.map(o => o.impr).sort((a, b) => a - b), medImpr = imprs[Math.floor(imprs.length / 2)] || 0;
    return all.map(o => {
      const pos = o.impr ? o.posW / o.impr : 0, ctr = o.impr ? o.clicks / o.impr * 100 : 0;
      let topQ = '', max = -1; o.qs.forEach((im, q) => { if (im > max) { max = im; topQ = q; } });
      const other = owner.get(topQ);
      const verdict = o.clicks > 0 && o.clicks >= topCut ? 'protect'
        : other && other !== o && other.clicks > o.clicks * 3 ? 'merge'
        : o.clicks === 0 && o.impr < medImpr ? 'review'
        : pos > 0 && pos <= 10 && ctr < 1 && o.impr >= medImpr ? 'title'
        : pos > 4 && pos <= 20 && o.impr >= medImpr ? 'update' : 'keep';
      return { p: o.p, path: pathOf(o.p), clicks: o.clicks, impr: o.impr, ctr, pos, queries: o.qs.size, topQ, verdict, note: NOTE[verdict], other: verdict === 'merge' ? pathOf(other.p) : '' };
    }).sort((a, b) => b.clicks - a.clicks || b.impr - a.impr);
  }
  window.CW_PAGEPLAN = { plan };
})();
