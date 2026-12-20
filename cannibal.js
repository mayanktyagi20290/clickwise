// Clickwise cannibalisation fixes (#cannibal). Pure functions: no DOM, no network, no storage.
// For each search where two or more of the site's pages compete (engine.js, exact query × page mode), picks the page
// to keep and says what to do with each of the others, with a short reason. Only Search Console data is used:
// clicks, impressions, position, the page address and the other searches each page gets.
(function () {
  'use strict';
  const STOP = new Set('a an the and or of for to in on at by with from is are how what which best top near me my your vs'.split(' '));
  const base = u => String(u || '').replace(/[?#].*$/, '');
  const pathOf = u => { try { return new URL(u).pathname || '/'; } catch (e) { return base(u).replace(/^https?:\/\/[^/]+/i, '') || '/'; } };
  const stem = w => w.length > 4 && w.endsWith('ies') ? w.slice(0, -3) + 'y' : w.length > 3 && w.endsWith('s') && !/(ss|us|is)$/.test(w) ? w.slice(0, -1) : w;
  const toks = s => String(s || '').toLowerCase().replace(/[^\p{L}\p{N}]+/gu, ' ').trim().split(' ').filter(w => w && !STOP.has(w)).map(stem);
  const lastSeg = p => p.replace(/\/+$/, '').split('/').pop() || '';
  // listing, paged, print or AMP copies of a page, or the same slug in another folder
  const COPY = /\/(tag|tags|category|categories|author|page|amp|print|feed|archive)(\/|$)|[-_](amp|print|copy|\d)$/i;
  function isCopyOf(lp, wp) {
    if (COPY.test(lp.replace(/\/+$/, ''))) return 'it looks like a listing, paged, print or AMP copy';
    const a = lastSeg(lp), b = lastSeg(wp);
    if (a && a === b && a.length > 3) return 'it has the same address ending as the page to keep, in another folder';
    return '';
  }
  // share of the search's own words found in the page address
  function slugMatch(q, p) {
    const qt = toks(q), pt = new Set(toks(pathOf(p).replace(/[-_/]/g, ' ')));
    return qt.length ? qt.filter(w => pt.has(w)).length / qt.length : 0;
  }
  const n0 = v => String(Math.round(v || 0));
  const p1 = v => (+v || 0).toFixed(1);

  function pickWinner(q, pages) {
    const ps = pages.map(p => ({ ...p, slug: slugMatch(q, p.p) }));
    const byClicks = ps.slice().sort((a, b) => b.clicks - a.clicks || a.pos - b.pos);
    const [a, b] = byClicks, totC = ps.reduce((s, p) => s + p.clicks, 0);
    if (totC >= 5 && a.clicks >= b.clicks * 1.2 && a.clicks - b.clicks >= 2)
      return { w: a, why: `It gets most of this search's clicks (${n0(a.clicks)} of ${n0(totC)}).` };
    const byPos = ps.slice().sort((x, y) => x.pos - y.pos);
    if (byPos[1].pos - byPos[0].pos >= 1)
      return { w: byPos[0], why: `Clicks are close, and it ranks higher (position ${p1(byPos[0].pos)} against ${p1(byPos[1].pos)}).` };
    const bySlug = ps.slice().sort((x, y) => y.slug - x.slug || y.impr - x.impr);
    if (bySlug[0].slug > bySlug[1].slug)
      return { w: bySlug[0], why: 'Clicks and rank are close, and its address matches the search best.' };
    const byImpr = ps.slice().sort((x, y) => y.impr - x.impr);
    return { w: byImpr[0], why: `Clicks and rank are close, and it gets the most impressions (${n0(byImpr[0].impr)}).` };
  }

  // one case: the search, the page to keep and an action for each of the others
  function fixCase(c, ctx) {
    const { w, why } = pickWinner(c.q, c.pages);
    const wq = ctx.byPage.get(base(w.p)) || new Map(), wp = pathOf(w.p);
    const others = c.pages.filter(p => p.p !== w.p).map(L => {
      const lp = pathOf(L.p), lq = ctx.byPage.get(base(L.p)) || new Map();
      let tot = 0, shared = 0, own = null;
      lq.forEach((im, q) => { tot += im; if (wq.has(q)) shared += im; else if (q !== c.q && (!own || im > own.impr)) own = { q, impr: im }; });
      const overlap = tot ? shared / tot : 1;
      const thisShare = tot ? (lq.get(c.q) || 0) / tot : 1;
      let action, kind, reason;
      const copy = isCopyOf(lp, wp);
      if (L.pos <= 3 && w.pos <= 3) {
        kind = 'keep'; action = 'Leave it for now and keep an eye on it.';
        reason = `Both pages show in the top 3 (${p1(w.pos)} and ${p1(L.pos)}), which can take more room on the results page.`;
      } else if (copy) {
        kind = 'canonical'; action = `Add a canonical tag on this page pointing to ${wp}.`;
        reason = `Google may see it as a duplicate: ${copy}.`;
      } else if (overlap >= 0.6) {
        kind = 'merge'; action = `Merge its useful content into ${wp}, then 301 redirect this address to ${wp}.`;
        reason = `${n0(overlap * 100)}% of its impressions come from searches that ${wp} also gets, so it adds little of its own.`;
      } else if (own && own.impr >= Math.max(10, (lq.get(c.q) || 0) * 0.3)) {
        kind = 'retarget'; action = `Re-target it to “${own.q}”: take “${c.q}” out of its title and H1, and link to ${wp} with “${c.q}” as the link text.`;
        reason = `Most of its impressions (${n0((1 - thisShare) * 100)}%) come from other searches, led by “${own.q}”, so it has a job of its own.`;
      } else {
        kind = 'link'; action = `Link from this page to ${wp} with “${c.q}” as the link text, and stop using “${c.q}” in its title.`;
        reason = 'It shares this search with the page to keep but has too little data to merge it safely.';
      }
      return { ...L, path: lp, kind, action, reason, own: kind === 'retarget' ? own.q : null, overlap };
    });
    const main = others.find(o => o.kind !== 'keep') || others[0];
    const LABEL = { keep: 'Watch', canonical: 'Add canonical', merge: 'Merge + 301', retarget: 'Re-target', link: 'Internal link' };
    const summary = main.kind === 'keep' ? `Keep ${wp} and ${main.path}; both rank in the top 3.`
      : `Keep ${wp}. ${others.filter(o => o.kind !== 'keep').map(o => `${LABEL[o.kind]}: ${o.path}`).join('; ')}.`;
    return { q: c.q, loss: c.loss, sev: c.sev, clicks: c.clicks, impr: c.impr, ctr: c.ctr, pos: c.pos,
      keep: { ...w, path: wp, why }, others, kind: main.kind, label: LABEL[main.kind], summary, watchOnly: others.every(o => o.kind === 'keep') };
  }

  const memo = new WeakMap();
  // A: engine analysis, D: data with QP rows. Returns { exact, cases } with cases sorted by clicks at stake.
  function plan(A, D) {
    if (!A || A.cannibalMode !== 'exact') return { exact: false, cases: [] };
    if (memo.has(A)) return memo.get(A);
    const isBrand = A.isBrand || (() => false), byPage = new Map();
    ((D && D.QP) || (A.data && A.data.QP) || []).forEach(r => {
      if (!r || !r.q || isBrand(r.q)) return;
      const u = base(r.p); if (!byPage.has(u)) byPage.set(u, new Map());
      const m = byPage.get(u); m.set(r.q, (m.get(r.q) || 0) + (r.impr || 0));
    });
    const cases = (A.cannibal || []).filter(c => c.pages && c.pages.length >= 2).map(c => fixCase(c, { byPage }))
      .sort((a, b) => b.loss - a.loss || b.impr - a.impr);
    const act = cases.filter(c => !c.watchOnly);
    const out = { exact: true, cases, stake: act.reduce((s, c) => s + c.loss, 0), n: act.length };
    memo.set(A, out);
    return out;
  }
  window.CW_CANNIBAL = { plan, fixCase, pickWinner, slugMatch, isCopyOf };
})();
