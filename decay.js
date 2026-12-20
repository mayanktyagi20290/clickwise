// Clickwise content decay (#content-decay). Pure functions: no DOM, no network, no storage.
// Finds pages whose clicks have slid steadily over about 14 weeks (seven 2-week windows), not pages that fell
// on one day, ranked by clicks a month at stake. A likely cause comes from the page's own numbers (rank slip,
// fewer impressions, CTR drop) and, when loaded, from its searches. The same weeks a year earlier set apart
// seasonal dips. Search Console data only: causes are likely, never proven.
(function () {
  'use strict';
  const DAY = 864e5, N = 7, LEN = 14;
  const ds = t => new Date(t).toISOString().slice(0, 10);
  const add = (s, n) => ds(Date.parse(s + 'T00:00:00Z') + n * DAY);
  const base = u => String(u || '').replace(/[?#].*$/, '');
  const pathOf = u => { try { return new URL(u).pathname || '/'; } catch (e) { return base(u).replace(/^https?:\/\/[^/]+/i, '') || '/'; } };
  const MIN_EARLY = 40;   // clicks in the first 4 weeks a page needs, so small pages don't raise alarms
  const MIN_DROP = 0.15;  // first 4 weeks against the last 4 weeks

  // Seven 2-week windows ending on the last day with data, oldest first, plus the first and last 4 weeks a year
  // earlier (364 days, so weekdays line up).
  function windows(latest) {
    const w = [];
    for (let i = 0; i < N; i++) { const e = add(latest, -(N - 1 - i) * LEN); w.push({ s: add(e, -(LEN - 1)), e }); }
    const early = { s: w[0].s, e: w[1].e }, late = { s: w[N - 2].s, e: w[N - 1].e };
    const yoy = [{ s: add(early.s, -364), e: add(early.e, -364) }, { s: add(late.s, -364), e: add(late.e, -364) }];
    return { w, early, late, yoy };
  }

  // rows of one window: { p or q, clicks, impr, pos }; trunc = the window hit its row limit, so a missing page is
  // unknown rather than zero
  function index(period) {
    const m = new Map();
    ((period && period.rows) || []).forEach(r => {
      const k = r.p ? base(r.p) : String(r.q || r.k || ''); if (!k) return;
      const o = m.get(k) || { clicks: 0, impr: 0, posW: 0 };
      o.clicks += +r.clicks || 0; o.impr += +r.impr || 0; o.posW += (+r.pos || 0) * (+r.impr || 0); m.set(k, o);
    });
    return { m, trunc: !!(period && period.trunc) };
  }
  const val = (ix, k) => { const o = ix.m.get(k); return o ? o : ix.trunc ? null : { clicks: 0, impr: 0, posW: 0 }; };
  const merge = l => { const o = l.reduce((a, b) => ({ clicks: a.clicks + b.clicks, impr: a.impr + b.impr, posW: a.posW + b.posW }), { clicks: 0, impr: 0, posW: 0 }); return { clicks: o.clicks, impr: o.impr, pos: o.impr ? o.posW / o.impr : null, ctr: o.impr ? o.clicks / o.impr * 100 : 0 }; };
  function fit(y) {
    const n = y.length, mx = (n - 1) / 2, my = y.reduce((a, b) => a + b, 0) / n;
    let sxy = 0, sxx = 0, syy = 0; y.forEach((v, i) => { sxy += (i - mx) * (v - my); sxx += (i - mx) ** 2; syy += (v - my) ** 2; });
    const slope = sxx ? sxy / sxx : 0; return { slope, r2: syy ? sxy * sxy / (sxx * syy) : 0 };
  }

  const FIX = {
    rank: 'Refresh it: update facts, dates and examples, cover what the pages now above it cover, add 2 or 3 internal links from strong pages, then ask Search Console to recrawl it.',
    ctr: 'Rewrite the title and meta description around its top search, and open with a short direct answer and an FAQ so AI answers can cite it.',
    demand: 'It still ranks, so don\'t rewrite it blind. See which searches dried up below: widen the page to the searches people use now, or check Seasonal planner if the topic has a season.',
    lost: 'Check it is still indexed and not replaced by another of your pages, then refresh it around the searches it lost.',
    mixed: 'Refresh the content and the title together, then check again in 2 weeks.'
  };
  // likely cause from the page's first and last 4 weeks
  function cause(e, l) {
    const dImpr = e.impr ? (l.impr - e.impr) / e.impr : 0, dPos = e.pos != null && l.pos != null ? l.pos - e.pos : 0;
    const dCtr = e.ctr ? (l.ctr - e.ctr) / e.ctr : 0;
    const f1 = v => v == null ? '—' : v.toFixed(1);
    if (dPos >= 1) return { kind: 'rank', label: 'Rank slipped', why: `Average position went from ${f1(e.pos)} to ${f1(l.pos)}.`, fix: FIX.rank };
    if (dImpr <= -0.5 && dPos < 0.5) return { kind: 'lost', label: 'Shows for fewer searches', why: `Impressions fell ${Math.round(-dImpr * 100)}% while rank held.`, fix: FIX.lost };
    if (dImpr <= -0.2) return { kind: 'demand', label: 'Fewer impressions', why: `Impressions fell ${Math.round(-dImpr * 100)}% while rank held (${f1(e.pos)} to ${f1(l.pos)}): fewer people search, or Google shows it for fewer searches.`, fix: FIX.demand };
    if (dCtr <= -0.2) return { kind: 'ctr', label: 'CTR dropped', why: `Rank and impressions held but fewer people click (CTR ${e.ctr.toFixed(1)}% to ${l.ctr.toFixed(1)}%): likely an AI Overview, another results-page feature or a stronger title above it.`, fix: FIX.ctr };
    return { kind: 'mixed', label: 'A bit of everything', why: `Position ${f1(e.pos)} to ${f1(l.pos)}, impressions ${Math.round(dImpr * 100)}%, CTR ${Math.round(dCtr * 100)}%: no single cause stands out.`, fix: FIX.mixed };
  }

  // periods: the seven windows' rows (same order as windows().w); yoy: the two year-earlier spans (or null).
  // opt: minEarly, minDrop.
  function detect(periods, yoy, opt) {
    opt = opt || {};
    const minEarly = opt.minEarly != null ? opt.minEarly : MIN_EARLY, minDrop = opt.minDrop != null ? opt.minDrop : MIN_DROP;
    if (!periods || periods.length < N) return { ready: false, pages: [], seasonal: [], sudden: 0 };
    const ix = periods.map(index), yx = yoy && yoy.length === 2 ? yoy.map(index) : null;
    const keys = new Set(); ix[0].m.forEach((o, k) => keys.add(k)); ix[1].m.forEach((o, k) => keys.add(k));
    const pages = [], seasonal = []; let sudden = 0;
    keys.forEach(k => {
      const s = ix.map(x => val(x, k)); if (s.some(v => !v)) return;
      const c = s.map(v => v.clicks), early = c[0] + c[1], late = c[N - 2] + c[N - 1];
      if (early < minEarly || late >= early * (1 - minDrop)) return;
      const drop = (early - late) / early;
      // steady, not sudden: falls across the windows, no single 2-week step carries most of the fall, no rebound
      const { slope, r2 } = fit(c), steps = c.slice(1).map((v, i) => c[i] - v), fall = (early - late) / 2;
      const downs = steps.filter((d, i) => c[i + 1] <= c[i] * 1.05).length, big = Math.max(...steps);
      if (slope >= 0 || c[N - 1] > c[N - 3] * 1.1) return;
      if (big > fall * 0.75 && big > Math.max(...steps.filter(d => d !== big).concat([0])) * 2.5) { sudden++; return; }
      if (r2 < 0.5 || downs < 4) return;
      const e = merge([s[0], s[1]]), l = merge([s[N - 2], s[N - 1]]);
      const row = { p: k, path: pathOf(k), series: c, early, late, drop: drop * 100, lost: (early - late) / 28 * 30, e, l,
        stage: drop < 0.3 ? 'early' : drop < 0.5 ? 'fading' : 'steep', cause: cause(e, l), r2 };
      // seasonal: the same weeks a year earlier fell by at least 60% as much
      if (yx) {
        const a = val(yx[0], k), b = val(yx[1], k);
        if (a && b && a.clicks >= minEarly / 2) {
          const yd = (a.clicks - b.clicks) / a.clicks; row.yoy = { early: a.clicks, late: b.clicks, drop: yd * 100 };
          if (yd >= drop * 0.6) { seasonal.push(row); return; }
        }
      }
      pages.push(row);
    });
    pages.sort((a, b) => b.lost - a.lost); seasonal.sort((a, b) => b.lost - a.lost);
    return { ready: true, pages, seasonal, sudden, lost: pages.reduce((s, r) => s + r.lost, 0), yoyChecked: !!yx };
  }

  // the page's searches, first 4 weeks against the last 4: which ones carried the fall and how
  function queries(early, late) {
    const a = index(early), b = index(late), keys = new Set([...a.m.keys(), ...b.m.keys()]), out = [];
    keys.forEach(q => {
      const x = val(a, q), y = val(b, q); if (!x || !y) return;
      const e = merge([x]), l = merge([y]); if (e.clicks < 2 && l.clicks < 2) return;
      const dImpr = e.impr ? (l.impr - e.impr) / e.impr : null, dPos = e.pos != null && l.pos != null ? l.pos - e.pos : null;
      let how;
      if (!l.impr) how = 'No longer shows';
      else if (dPos != null && dPos >= 1) how = 'Rank slipped';
      else if (dImpr != null && dImpr <= -0.2) how = 'Fewer searches';
      else if (e.ctr && (l.ctr - e.ctr) / e.ctr <= -0.2) how = 'CTR dropped';
      else if (l.clicks >= e.clicks) how = 'Held or grew';
      else how = 'Small slip';
      out.push({ q, e, l, lost: e.clicks - l.clicks, how });
    });
    out.sort((x, y) => y.lost - x.lost);
    const fell = out.filter(r => r.lost > 0), tot = fell.reduce((s, r) => s + r.lost, 0), cnt = {};
    fell.forEach(r => { cnt[r.how] = (cnt[r.how] || 0) + r.lost; });
    const main = Object.entries(cnt).sort((x, y) => y[1] - x[1])[0];
    return { rows: out, lost: tot, main: main ? { how: main[0], share: tot ? main[1] / tot * 100 : 0 } : null };
  }

  window.CW_DECAY = { windows, detect, cause, queries, FIX };
})();
