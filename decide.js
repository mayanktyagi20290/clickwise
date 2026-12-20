// Clickwise business decisions from Search Console data only: Money pages, Demand radar, Brand health, Market gaps
// and the Weekly owner summary. Pure functions: no DOM, no network, no storage (the view keeps the money-page list).
// Every number comes from the loaded Search Console rows. Estimates are labelled as estimates and say what they assume;
// nothing here adds search volume, revenue or any data Search Console does not give.
(function () {
  'use strict';
  const CW = window.CW;
  const pathOf = u => CW && CW.pathOf ? CW.pathOf(u) : String(u).replace(/^https?:\/\/[^/]+/i, '') || '/';
  const sum = (a, k) => a.reduce((s, r) => s + (r[k] || 0), 0);
  const pc = (a, b) => b ? (a - b) / b * 100 : null;
  const QUESTION = /^(who|what|when|where|why|how|which|can|could|does|do|did|is|are|was|were|should|will|would)\b/i;

  // ── Money pages ──
  // Entries are paths. "/pricing" matches that page only; "/products/" (ending in a slash) matches the whole folder.
  const MONEY_HINT = /\/(pricing|plans?|prices?|products?|shop|store|buy|order|checkout|cart|contact(-us)?|demo|book(ing)?|quote|get-started|sign-?up|trial|services?|hire|enquiry|inquiry)(\/|$|[-_.?#])/i;
  function normEntry(s) {
    let v = String(s || '').trim();
    if (!v) return null;
    if (/^https?:\/\//i.test(v)) v = pathOf(v);
    if (!v.startsWith('/')) v = '/' + v;
    return v.slice(0, 300);
  }
  const matchOne = (path, e) => e.endsWith('/') && e !== '/' ? path === e.slice(0, -1) || path.startsWith(e) : path === e;
  function matcher(list) {
    const L = (list || []).map(normEntry).filter(Boolean);
    return urlOrPath => { if (!L.length || !urlOrPath) return null; const p = urlOrPath.startsWith('/') ? urlOrPath : pathOf(urlOrPath); return L.find(e => matchOne(p, e)) || null; };
  }
  // pages whose address looks like a pricing, product, contact or sign-up page; only a suggestion, the owner decides
  function suggestMoney(P, list, n) {
    const m = matcher(list);
    return (P || []).filter(r => MONEY_HINT.test(r.path || pathOf(r.p)) && !m(r.p)).sort((a, b) => b.clicks - a.clicks).slice(0, n || 8)
      .map(r => ({ path: r.path || pathOf(r.p), url: r.p, clicks: r.clicks, impr: r.impr }));
  }
  // previous-period rows scaled to the current period's length, so totals compare fairly
  function prevScale(A, D) {
    const cur = A.days || D.days || 0, prev = D.prevDays || (D.prevC && D.prevC.length) || cur;
    return cur && prev ? cur / prev : 1;
  }
  function moneyRows(A, D, list) {
    const entries = (list || []).map(normEntry).filter(Boolean), f = prevScale(A, D), hasPrev = !!(D.prevP && D.prevP.length);
    const siteClicks = (A.site && A.site.clicks) || sum(A.P || [], 'clicks') || 0;
    return entries.map(e => {
      const pages = (A.P || []).filter(r => matchOne(r.path || pathOf(r.p), e));
      const prev = hasPrev ? D.prevP.filter(r => matchOne(pathOf(r.p), e)) : [];
      const clicks = sum(pages, 'clicks'), impr = sum(pages, 'impr');
      const pos = impr ? pages.reduce((s, r) => s + (r.pos || 0) * r.impr, 0) / impr : null;
      const pClicks = sum(prev, 'clicks') * f, pImpr = sum(prev, 'impr') * f;
      return { entry: e, folder: e.endsWith('/') && e !== '/', pages: pages.length, clicks, impr, ctr: impr ? clicks / impr * 100 : null, pos,
        share: siteClicks ? clicks / siteClicks * 100 : null,
        prev: hasPrev ? { clicks: pClicks, impr: pImpr } : null, change: hasPrev ? { clicks: pc(clicks, pClicks), impr: pc(impr, pImpr) } : null };
    });
  }
  // Today's actions and other lists: actions on money pages first, score order kept inside each group
  const pageOf = g => g.page ? (g.page.url || g.page.path) : g.subject && g.subject.kind === 'page' ? (g.subject.url || g.subject.label) : null;
  function moneyFirst(items, isMoney) {
    if (!isMoney) return items.slice();
    const a = [], b = [];
    items.forEach(g => (isMoney(pageOf(g)) ? a : b).push(g));
    return a.concat(b);
  }

  // ── Demand radar ──
  const STOP = new Set(('a an the for and or to in of on at by with from is are am be was were how what why when where which who whom whose ' +
    'can could does do did should will would my your our me i you we it its this that these those best top near vs versus near me get').split(' '));
  const tokens = q => String(q).toLowerCase().replace(/[^\p{L}\p{N}\s-]/gu, ' ').split(/\s+/).filter(w => w && !STOP.has(w) && !/^(19|20)\d\d$/.test(w));
  function candidates(q) {
    const t = tokens(q), out = [];
    for (let i = 0; i + 1 < t.length; i++) out.push(t[i] + ' ' + t[i + 1]);
    return out.length ? out : t.slice(0, 1);
  }
  // Groups searches into topics (the two-word phrase they share with the most impressions) and compares each topic's
  // impressions with the previous period. Impressions measure demand Search Console showed you for; no outside volume.
  function demand(A, D, opts) {
    opts = opts || {};
    if (!D.prevQ || !D.prevQ.length) return { ready: false, reason: 'Load a comparison period to see which topics are growing.' };
    const isBrand = A.isBrand || (() => false), f = prevScale(A, D);
    const cur = (A.Q || []).filter(r => !r.brand && !isBrand(r.q)), prev = D.prevQ.filter(r => !isBrand(r.q));
    const weight = new Map();
    const add = (q, v) => candidates(q).forEach(c => weight.set(c, (weight.get(c) || 0) + v));
    cur.forEach(r => add(r.q, r.impr)); prev.forEach(r => add(r.q, r.impr * f));
    const topicOf = q => candidates(q).reduce((b, c) => (weight.get(c) || 0) > (weight.get(b) || 0) ? c : b, candidates(q)[0] || null);
    const T = new Map();
    const get = k => { if (!T.has(k)) T.set(k, { topic: k, impr: 0, clicks: 0, pImpr: 0, pClicks: 0, n: 0, q: [] }); return T.get(k); };
    cur.forEach(r => { const k = topicOf(r.q); if (!k) return; const o = get(k); o.impr += r.impr; o.clicks += r.clicks; o.n++; o.q.push(r); });
    prev.forEach(r => { const k = topicOf(r.q); if (!k) return; const o = get(k); o.pImpr += r.impr * f; o.pClicks += r.clicks * f; });
    const floor = Math.max(50, opts.floor || A.imprFloor || 0);
    // a topic is named after its biggest search now (or before, when it has none now), so owners read real searches
    const pTop = new Map(); prev.forEach(r => { const k = topicOf(r.q), o = pTop.get(k); if (k && (!o || r.impr > o.impr)) pTop.set(k, r); });
    const topics = [...T.values()].map(o => { const q = o.q.sort((a, b) => b.impr - a.impr).slice(0, 3).map(r => r.q);
      return { ...o, key: o.topic, topic: q[0] || (pTop.get(o.topic) || {}).q || o.topic, gain: o.impr - o.pImpr, change: pc(o.impr, o.pImpr), q: q.slice(1) }; });
    const rising = topics.filter(o => o.gain > 0 && o.impr >= floor && (o.change == null || o.change >= 10)).sort((a, b) => b.gain - a.gain);
    const falling = topics.filter(o => o.gain < 0 && o.pImpr >= floor && o.change <= -10).sort((a, b) => a.gain - b.gain);
    const pm = new Map(prev.map(r => [r.q, r]));
    const qRows = cur.map(r => { const p = pm.get(r.q); return { q: r.q, impr: r.impr, clicks: r.clicks, pos: r.pos, pImpr: p ? p.impr * f : 0, isNew: !p }; });
    const qFloor = Math.max(20, Math.round(floor / 2));
    const questions = qRows.filter(r => QUESTION.test(r.q) && r.impr >= qFloor && r.impr > r.pImpr * 1.1).map(r => ({ ...r, gain: r.impr - r.pImpr })).sort((a, b) => b.gain - a.gain);
    // "new" means not in the previous period's rows; an export that stopped at its row limit may have missed it
    const fresh = qRows.filter(r => r.isNew && r.impr >= qFloor).sort((a, b) => b.impr - a.impr);
    return { ready: true, rising, falling, questions, fresh, capped: !!(D.prevRowCap && D.prevQ.length >= D.prevRowCap) };
  }

  // ── Brand health ──
  function brand(A, D) {
    const isBrand = A.isBrand || (() => false), f = prevScale(A, D);
    const b = (A.totB && A.totB.clicks) || 0, nb = (A.totNB && A.totNB.clicks) || 0, tot = b + nb;
    const hasPrev = !!(D.prevQ && D.prevQ.length);
    let pb = null, pnb = null;
    if (hasPrev) { pb = sum(D.prevQ.filter(r => isBrand(r.q)), 'clicks') * f; pnb = sum(D.prevQ.filter(r => !isBrand(r.q)), 'clicks') * f; }
    const share = tot ? nb / tot * 100 : null, pShare = hasPrev && pb + pnb ? pnb / (pb + pnb) * 100 : null;
    const chB = hasPrev ? pc(b, pb) : null, chNB = hasPrev ? pc(nb, pnb) : null;
    let verdict, tone;
    if (!tot) { verdict = 'Not enough search clicks to judge yet.'; tone = ''; }
    else if (chNB != null && chB != null && chNB > chB + 5 && chNB > 0) { verdict = 'New people are finding you: clicks from non-brand searches grew faster than clicks from people searching your name.'; tone = 'gain'; }
    else if (chNB != null && chNB < -10 && (chB == null || chB > chNB + 5)) { verdict = 'Fewer new people are finding you: non-brand clicks fell while brand clicks held up better.'; tone = 'risk'; }
    else if (share != null && share < 40) { verdict = 'Most search clicks come from people who already know your name. Growth depends on reaching people who do not.'; tone = 'watch'; }
    else if (share != null && share >= 60) { verdict = 'Most search clicks come from people who did not search your name: search is bringing in new demand.'; tone = 'gain'; }
    else { verdict = 'Search clicks are split between people who know you and new people.'; tone = ''; }
    return { brand: b, nonBrand: nb, share, prev: hasPrev ? { brand: pb, nonBrand: pnb, share: pShare } : null, change: { brand: chB, nonBrand: chNB, share: pShare != null && share != null ? share - pShare : null }, verdict, tone, terms: !!A.brandRx && !/yourbrand/.test(A.brandRx) };
  }
  // daily rows → Monday-start weeks; a week at either end with fewer than 7 days is marked partial
  function weekly(rows) {
    const m = new Map();
    (rows || []).forEach(r => {
      const d = new Date(r.d + 'T00:00:00Z'), dow = (d.getUTCDay() + 6) % 7; d.setUTCDate(d.getUTCDate() - dow);
      const k = d.toISOString().slice(0, 10), o = m.get(k) || { w: k, clicks: 0, impr: 0, days: 0 };
      o.clicks += r.clicks || 0; o.impr += r.impr || 0; o.days++; m.set(k, o);
    });
    return [...m.values()].sort((a, b) => a.w.localeCompare(b.w)).map(o => ({ ...o, partial: o.days < 7 }));
  }

  // ── Market gaps ──
  const COUNTRY = { ind: 'India', usa: 'United States', gbr: 'United Kingdom', can: 'Canada', aus: 'Australia', deu: 'Germany', fra: 'France', sgp: 'Singapore', are: 'United Arab Emirates', sau: 'Saudi Arabia', pak: 'Pakistan', bgd: 'Bangladesh', npl: 'Nepal', lka: 'Sri Lanka', phl: 'Philippines', idn: 'Indonesia', mys: 'Malaysia', nga: 'Nigeria', ken: 'Kenya', zaf: 'South Africa', egy: 'Egypt', bra: 'Brazil', mex: 'Mexico', esp: 'Spain', ita: 'Italy', nld: 'Netherlands', irl: 'Ireland', nzl: 'New Zealand', jpn: 'Japan', kor: 'South Korea', chn: 'China', hkg: 'Hong Kong', twn: 'Taiwan', tha: 'Thailand', vnm: 'Vietnam', tur: 'Turkey', rus: 'Russia', pol: 'Poland', swe: 'Sweden', che: 'Switzerland', qat: 'Qatar', kwt: 'Kuwait', omn: 'Oman' };
  const countryName = c => { const s = String(c || ''); return COUNTRY[s.toLowerCase()] || (/^[a-z]{3}$/i.test(s) ? s.toUpperCase() : s); };
  const DEVICE = { MOBILE: 'Mobile', DESKTOP: 'Desktop', TABLET: 'Tablet' };
  // A country or device is a gap when people there see the site often but click far less than the site average.
  // "Untapped" = clicks a month if its CTR matched the site average: an estimate from Search Console's own numbers.
  function segGaps(rows, label, days) {
    rows = (rows || []).filter(r => r && r.impr > 0);
    const ti = sum(rows, 'impr'), tc = sum(rows, 'clicks');
    if (rows.length < 2 || !ti) return [];
    const avg = tc / ti * 100, sitePos = rows.reduce((s, r) => s + (r.pos || 0) * r.impr, 0) / ti;
    const minImpr = Math.max(500, ti * 0.01);
    return rows.filter(r => r.impr >= minImpr).map(r => {
      const ctr = r.clicks / r.impr * 100, posGap = r.pos && sitePos ? r.pos - sitePos : null;
      return { name: label(r.d), impr: r.impr, clicks: r.clicks, ctr, pos: r.pos || null, avg,
        untapped: Math.round(Math.max(0, r.impr * (avg - ctr) / 100) * 30 / Math.max(1, days)),
        why: posGap != null && posGap >= 3 ? 'You rank lower here than elsewhere' : 'People see you here but click less' };
    }).filter(r => r.ctr < r.avg * 0.7 && r.untapped >= 1).sort((a, b) => b.untapped - a.untapped);
  }
  function gaps(A, D) {
    const days = A.days || D.days || 90;
    const queries = (A.ctrQueries || []).slice(0, 10).map(r => ({ q: r.q, impr: r.impr, clicks: r.clicks, ctr: r.ctr, pos: r.pos, lo: Math.round(r.gainLo || 0), hi: Math.round(r.gainHi || 0), serp: !!r.serp }));
    return { countries: segGaps(D.Countries, countryName, days), hasCountries: !!(D.Countries && D.Countries.length), devices: segGaps(D.Dev, d => DEVICE[String(d).toUpperCase()] || d, days), hasDevices: !!(D.Dev && D.Dev.length), queries };
  }

  // ── Weekly owner summary ──
  // The last 7 days with data against the 7 before (site totals), plus the period comparison for searches and topics.
  function lastWeeks(C) {
    const c = (C || []).slice().sort((a, b) => a.d.localeCompare(b.d));
    if (c.length < 14) return null;
    const cur = c.slice(-7), prev = c.slice(-14, -7);
    const a = { clicks: sum(cur, 'clicks'), impr: sum(cur, 'impr') }, b = { clicks: sum(prev, 'clicks'), impr: sum(prev, 'impr') };
    return { cur: a, prev: b, start: cur[0].d, end: cur[6].d, change: { clicks: pc(a.clicks, b.clicks), impr: pc(a.impr, b.impr) } };
  }
  const n0 = v => CW && CW.fmtN ? CW.fmtN(Math.round(v)) : String(Math.round(v));
  const p0 = v => (v > 0 ? '+' : '') + Math.round(v) + '%';
  // ctx: { money: moneyRows(), actions: rows from today.js pick(), demand, brand, gaps } (each optional)
  function summary(A, D, ctx) {
    ctx = ctx || {};
    const wins = [], risks = [], decisions = [];
    const wk = lastWeeks(D.C), dm = ctx.demand, br = ctx.brand, gp = ctx.gaps, money = ctx.money || [];
    if (wk && wk.change.clicks != null) {
      const t = `Search clicks were ${n0(wk.cur.clicks)} in the last 7 days, ${p0(wk.change.clicks)} on the week before.`;
      if (wk.change.clicks >= 3) wins.push({ text: t, link: '#stats', w: wk.change.clicks }); else if (wk.change.clicks <= -3) risks.push({ text: t, link: '#why', w: -wk.change.clicks });
    }
    money.filter(m => m.change && m.change.clicks != null && m.prev && m.prev.clicks >= 5).forEach(m => {
      const t = `Money page ${m.entry} got ${n0(m.clicks)} clicks, ${p0(m.change.clicks)} on the previous period.`;
      if (m.change.clicks >= 10) wins.push({ text: t, link: '#decide?s=money', w: 50 + m.change.clicks }); else if (m.change.clicks <= -10) risks.push({ text: t, link: '#decide?s=money', w: 50 - m.change.clicks });
    });
    if (dm && dm.ready) {
      dm.rising.slice(0, 3).forEach((r, i) => wins.push({ text: `Growing demand for “${r.topic}” and related searches: ${n0(r.impr)} impressions, ${r.change == null ? 'new this period' : p0(r.change) + ' on the previous period'}.`, link: '#decide?s=demand', w: 30 - i }));
      const named = new Set(dm.rising.slice(0, 3).map(r => r.topic));
      (dm.questions || []).filter(r => !named.has(r.q)).slice(0, 2).forEach((r, i) => wins.push({ text: `More people ask “${r.q}”: ${n0(r.impr)} impressions, up from ${n0(r.pImpr)}.`, link: '#decide?s=demand', w: 15 - i }));
      dm.falling.slice(0, 3).forEach((f, i) => risks.push({ text: `Less demand for “${f.topic}” and related searches: impressions ${p0(f.change)} on the previous period.`, link: '#decide?s=demand', w: 25 - i }));
    }
    // pages with clearly more or fewer clicks than in the previous period (scaled to the same number of days)
    if (D.prevP && D.prevP.length) {
      const f = prevScale(A, D), pm = new Map(D.prevP.map(r => [r.p, r]));
      const up = (A.P || []).map(r => { const pv = pm.get(r.p); return pv ? { path: r.path || CW.pathOf(r.p), clicks: r.clicks, prev: pv.clicks * f } : null; })
        .filter(x => x && x.prev >= 20 && x.clicks >= x.prev * 1.2).sort((a, b) => (b.clicks - b.prev) - (a.clicks - a.prev));
      up.slice(0, 2).forEach((x, i) => wins.push({ text: `Page ${x.path} got ${n0(x.clicks)} clicks, ${p0(pc(x.clicks, x.prev))} on the previous period.`, link: '#pages', w: 12 - i }));
    }
    ((A.decay && A.decay.pages) || []).slice(0, 2).forEach((x, i) => { if (x.cur && x.prev && x.prev.clicks > x.cur.clicks) risks.push({ text: `Page ${x.path || CW.pathOf(x.p)} got ${n0(x.cur.clicks)} clicks, down from ${n0(x.prev.clicks)} in the previous period.`, link: '#decay', w: 20 - i }); });
    if (br && br.change && br.change.nonBrand != null) {
      const t = `Clicks from people who did not search your name: ${n0(br.nonBrand)}, ${p0(br.change.nonBrand)} on the previous period.`;
      if (br.change.nonBrand >= 5) wins.push({ text: t, link: '#decide?s=brand', w: 20 }); else if (br.change.nonBrand <= -5) risks.push({ text: t, link: '#decide?s=brand', w: 35 });
    }
    // searches that kept rank and impressions but lost clicks (aio.js): a likely sign, said as one
    const ai = ctx.aio;
    if (ai && ai.ready && ai.rows.length) risks.push({ text: `About ${n0(ai.lost)} clicks a month likely going to Google's AI answers: ${ai.rows.length} search${ai.rows.length === 1 ? '' : 'es'} kept ${ai.rows.length === 1 ? 'its' : 'their'} rank and impressions but lost clicks, led by “${ai.rows[0].q}”.`, link: '#aio', w: 40 });
    // searches split between two or more of the site's pages (cannibal.js)
    const cn = ctx.cannibal;
    if (cn && cn.exact && cn.n && cn.stake >= 10) { const c = cn.cases.find(x => !x.watchOnly); risks.push({ text: `${cn.n} search${cn.n === 1 ? ' is' : 'es are'} split between two or more of your pages, up to ${n0(cn.stake)} clicks a month at stake, led by “${c.q}” (keep ${c.keep.path}).`, link: '#cannibal', w: 30 }); }
    if (gp) gp.countries.slice(0, 2).forEach((g, i) => risks.push({ text: `${g.name} sees you often but clicks less: about ${n0(g.untapped)} clicks a month untapped if its click rate matched your average.`, link: '#decide?s=gaps', w: 10 - i }));
    if (gp && gp.devices[0]) { const g = gp.devices[0]; risks.push({ text: `${g.name} visitors click less: about ${n0(g.untapped)} clicks a month untapped if their click rate matched your average.`, link: '#decide?s=gaps', w: 8 }); }
    (ctx.actions || []).slice(0, 3).forEach(r => decisions.push({ text: `${r.money ? 'Money page. ' : ''}${r.label}${r.page ? ' on ' + r.page.path : ''}${r.query ? ` for “${r.query}”` : ''}: about ${n0(r.lo)}–${n0(r.hi)} more clicks a month.`, link: '#opp?id=' + encodeURIComponent(r.id) }));
    if (ai && ai.ready && ai.pages[0] && decisions.length < 3 && !decisions.some(d => ai.pages[0].q.some(q => d.text.includes(`“${q}”`)))) decisions.push({ text: `Rework ${ai.pages[0].page.path} for AI answers (answer-first summary, FAQ): about ${n0(ai.pages[0].lost)} clicks a month likely lost.`, link: '#aio' });
    if (dm && dm.ready && dm.rising[0] && decisions.length < 3) decisions.push({ text: `Create or expand a page for “${dm.rising[0].topic}”, since searches for it are growing.`, link: '#decide?s=demand' });
    if (gp) gp.queries.forEach(q => { if (decisions.length < 3) decisions.push({ text: `Rewrite the title for “${q.q}”: it ranks ${q.pos.toFixed(1)} but few people click. About ${n0(q.lo)}–${n0(q.hi)} more clicks a month.`, link: '#ctr' }); });
    const top = l => l.sort((a, b) => (b.w || 0) - (a.w || 0)).slice(0, 3).map(({ text, link }) => ({ text, link }));
    return { week: wk, wins: top(wins), risks: top(risks), decisions: decisions.slice(0, 3) };
  }
  function summaryText(S, site) {
    const sec = (t, l) => `${t}\n${l.length ? l.map((x, i) => `${i + 1}. ${x.text}`).join('\n') : '- Nothing to report from the data.'}`;
    return [`Weekly search summary${site ? ' for ' + site : ''}${S.week ? ` (${S.week.start} to ${S.week.end})` : ''}`, sec('Wins', S.wins), sec('Risks', S.risks), sec('Decisions', S.decisions), 'From Google Search Console data, built by Clickwise.'].join('\n\n');
  }

  window.CW_DECIDE = { MONEY_HINT, normEntry, matcher, suggestMoney, moneyRows, moneyFirst, pageOf, prevScale, candidates, demand, brand, weekly, countryName, segGaps, gaps, lastWeeks, summary, summaryText };
})();
