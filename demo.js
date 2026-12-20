// Sample data for a fictional outdoor-gear site. Deterministic.
(function () {
  'use strict';
  function rng(seed) { return function () { seed |= 0; seed = seed + 0x6D2B79F5 | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }

  function build() {
    const R = rng(42);
    const pick = a => a[Math.floor(R() * a.length)];
    const between = (a, b) => a + R() * (b - a);
    const host = 'https://www.trailcraft.co';
    const exp = window.CW.expCtr;

    const pages = [];
    const addPage = (path, opts) => { const p = { p: host + path, ...opts }; pages.push(p); return p; };

    // pages with topic seeds
    const gear = ['hiking boots', 'trail running shoes', 'backpacking tent', 'sleeping bag', 'trekking poles', 'rain jacket', 'hiking backpack', 'headlamp', 'water filter', 'camping stove', 'down jacket', 'hiking socks'];
    const trails = [['himalaya', 'triund trek'], ['himalaya', 'kedarkantha trek'], ['himalaya', 'hampta pass'], ['himalaya', 'valley of flowers'], ['western-ghats', 'kalsubai peak'], ['western-ghats', 'rajmachi trek'], ['western-ghats', 'kudremukh trek'], ['northeast', 'dzukou valley'], ['himalaya', 'roopkund trek'], ['himalaya', 'brahmatal trek']];
    const guides = ['how to layer clothes for trekking', 'how to choose hiking boots', 'what to pack for a winter trek', 'how to prevent altitude sickness', 'how to set up a tent', 'leave no trace principles', 'how to read a topographic map', 'how to waterproof boots', 'beginner trekking fitness plan', 'how to pack a backpack'];
    const compares = [['hiking boots', 'trail runners'], ['down jacket', 'synthetic jacket'], ['water filter', 'purification tablets']];
    const slug = s => s.replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');

    const home = addPage('/', { kind: 'home' });
    addPage('/login', { kind: 'login' });
    const gearPages = gear.map(g => addPage('/gear/' + slug(g), { kind: 'gear', topic: g }));
    const reviewPages = gear.slice(0, 8).map(g => addPage('/reviews/best-' + slug(g), { kind: 'review', topic: g }));
    const trailPages = trails.map(([reg, t]) => addPage('/trails/' + reg + '/' + slug(t), { kind: 'trail', topic: t }));
    const guidePages = guides.map(g => addPage('/guides/' + slug(g), { kind: 'guide', topic: g }));
    const blogPages = ['best treks in india 2026', 'monsoon trekking tips', 'solo trekking safety for women', 'budget trekking gear list'].map(g => addPage('/blog/' + slug(g), { kind: 'blog', topic: g }));
    const comparePages = compares.map(([a, b]) => addPage('/compare/' + slug(a) + '-vs-' + slug(b), { kind: 'compare', topic: a + ' vs ' + b, a, b }));
    addPage('/about', { kind: 'about' });

    // query templates per page
    const QP = []; // query × page
    // a few pages have weak titles: every query on them under-performs
    [gearPages, trailPages, guidePages].forEach(list => list.forEach((pg, i) => { if (i % 4 === 2) pg.weak = 0.35; }));
    const push = (q, page, pos, impr, ctrFactor) => {
      pos = Math.max(1, Math.min(60, pos));
      ctrFactor *= page.weak || 1;
      impr = Math.max(3, Math.round(impr));
      const ctr = Math.min(70, exp(pos) * ctrFactor * between(0.75, 1.25));
      const clicks = Math.round(impr * ctr / 100);
      QP.push({ q, p: page.p, clicks, impr, ctr: impr ? clicks / impr * 100 : 0, pos });
    };
    // brand
    ['trailcraft', 'trailcraft india', 'trail craft', 'trailcraft coupon', 'trailcraft boots', 'trailcraft reviews', 'trialcraft', 'trailcraf shoes'].forEach((q, i) => push(q, i === 4 ? gearPages[0] : home, between(1, 1.6), between(400, 3200) / (i + 1), 2.2));
    gearPages.forEach((pg, i) => {
      const g = pg.topic;
      const base = between(1500, 9000) / (1 + i * 0.25);
      push(g, pg, between(6, 16), base, 1);
      push('buy ' + g + ' online', pg, between(3, 9), base * 0.25, 1.1);
      push(g + ' price', pg, between(4, 12), base * 0.3, 0.9);
      push(g + ' for women', pg, between(8, 22), base * 0.18, 1);
      push(g + ' india', pg, between(4, 11), base * 0.35, i % 3 === 0 ? 0.4 : 1);
      if (i < 8) {
        // cannibalisation: review page and gear page both rank for "best X"
        push('best ' + g, reviewPages[i], between(4, 9), base * 0.5, 0.8);
        if (i % 2 === 0) push('best ' + g, pg, between(9, 18), base * 0.35, 0.8);
        push('best ' + g + ' 2026', reviewPages[i], between(5, 13), base * 0.2, 0.7);
        push(g + ' review', reviewPages[i], between(3, 8), base * 0.15, 1);
        push('top 10 ' + g + ' under 5000', reviewPages[i], between(7, 19), base * 0.12, 1);
      }
    });
    trailPages.forEach((pg, i) => {
      const t = pg.topic;
      const base = between(2000, 14000) / (1 + i * 0.2);
      push(t, pg, between(2, 7), base, i % 4 === 1 ? 0.3 : 1); // some AI-overview style suppression
      push(t + ' distance', pg, between(1, 4), base * 0.2, 0.25);
      push(t + ' difficulty level', pg, between(2, 6), base * 0.12, 0.3);
      push('how to reach ' + t, pg, between(3, 9), base * 0.18, 0.6);
      push('best time for ' + t, pg, between(2, 8), base * 0.22, 0.5);
      push(t + ' itinerary 4 days', pg, between(5, 15), base * 0.1, 1);
      push('is ' + t + ' safe for beginners in winter', pg, between(3, 12), base * 0.05, 0.6);
      push(t + ' cost', pg, between(6, 18), base * 0.15, 1);
      if (i % 3 === 0) push(t + ' altitude in meters', pg, between(1, 2.5), base * 0.12, 0.02); // answered on the results page
    });
    guidePages.forEach((pg, i) => {
      const g = pg.topic;
      const base = between(800, 6000);
      push(g, pg, between(2, 14), base, i % 3 === 0 ? 0.35 : 0.9);
      push(g.replace(/^how to /, '') + ' tips', pg, between(5, 18), base * 0.3, 1);
      push(g + ' step by step for beginners', pg, between(4, 16), base * 0.08, 0.8);
      push('what is the best way ' + g.replace(/^how /, ''), pg, between(6, 20), base * 0.06, 0.7);
    });
    blogPages.forEach((pg, i) => {
      const base = between(1500, 8000);
      push(pg.topic, pg, between(3, 12), base, 0.7);
      push(pg.topic.replace(' 2026', ''), pg, between(6, 20), base * 0.6, 0.8);
      push(pg.topic + ' list', pg, between(8, 24), base * 0.2, 1);
    });
    comparePages.forEach(pg => {
      const base = between(600, 3000);
      push(pg.a + ' vs ' + pg.b, pg, between(1, 3), base, 1);
      push('difference between ' + pg.a + ' and ' + pg.b, pg, between(2, 6), base * 0.4, 0.5);
      push(pg.a + ' or ' + pg.b + ' for himalayan trek', pg, between(4, 12), base * 0.2, 1);
    });
    // long tail noise
    for (let i = 0; i < 220; i++) {
      const pg = pick(pages.filter(p => !['login', 'about'].includes(p.kind)));
      const mods = ['near delhi', 'for beginners', 'checklist', 'in december', 'with kids', 'under 2000', 'lightweight', 'waterproof', 'for monsoon', 'rental', 'decathlon alternative', 'reddit'];
      const t = (pg.topic || 'trekking gear') + ' ' + pick(mods);
      push(t, pg, between(4, 45), between(10, 400), 1);
    }

    // aggregate query and page tables
    const byQ = new Map(), byP = new Map();
    const add = (m, k, r) => { const o = m.get(k) || { clicks: 0, impr: 0, posW: 0 }; o.clicks += r.clicks; o.impr += r.impr; o.posW += r.pos * r.impr; m.set(k, o); };
    QP.forEach(r => { add(byQ, r.q, r); add(byP, r.p, r); });
    const fin = (m, key) => [...m.entries()].map(([k, o]) => ({ [key]: k, clicks: o.clicks, impr: o.impr, ctr: o.impr ? o.clicks / o.impr * 100 : 0, pos: o.posW / Math.max(1, o.impr) }));
    const Q = fin(byQ, 'q').sort((a, b) => b.clicks - a.clicks);
    const P = fin(byP, 'p').sort((a, b) => b.clicks - a.clicks);
    // login page gets some brand traffic
    P.push({ p: host + '/login', clicks: 820, impr: 1900, ctr: 43.2, pos: 1.4 });

    // previous period: most pages a bit lower; a few decaying pages were stronger
    const decaying = new Set([trailPages[1].p, guidePages[0].p, blogPages[0].p, gearPages[2].p, reviewPages[3].p]);
    const prevP = P.map(r => {
      const f = decaying.has(r.p) ? between(1.6, 2.6) : between(0.75, 1.05);
      const posShift = decaying.has(r.p) ? -between(2, 5) : between(0, 1.5);
      const impr = Math.round(r.impr * (decaying.has(r.p) ? between(1.0, 1.5) : between(0.8, 1.0)));
      const clicks = Math.round(r.clicks * f);
      return { p: r.p, clicks, impr, ctr: impr ? clicks / impr * 100 : 0, pos: Math.max(1, r.pos + posShift) };
    });
    const qPage = new Map(); QP.forEach(r => { if (!qPage.has(r.q)) qPage.set(r.q, r.p); });
    const prevQ = Q.map(r => {
      const d = decaying.has(qPage.get(r.q));
      const clicks = Math.round(r.clicks * (d ? between(1.6, 2.6) : between(0.75, 1.05)));
      const impr = Math.round(r.impr * between(0.85, 1.1));
      return { q: r.q, clicks, impr, ctr: impr ? clicks / impr * 100 : 0, pos: Math.max(1, r.pos + (d ? -between(2, 5) : between(0, 1.5))) };
    });
    // AI Overview pattern: a few informational searches kept their rank and impressions but lost most of their
    // clicks. Fixed values, no random draws, so the rest of the sample stays the same.
    const AIO = ['how to read a topographic map', 'leave no trace principles', 'how to pack a backpack', 'how to reach valley of flowers', 'valley of flowers distance', 'best time for triund trek'];
    prevQ.forEach(r => {
      if (!AIO.includes(r.q)) return;
      const c = Q.find(x => x.q === r.q); if (!c) return;
      r.impr = Math.round(c.impr * 0.92); r.clicks = Math.round(c.clicks * 2.6); r.pos = c.pos + 0.2; r.ctr = r.clicks / r.impr * 100;
    });

    // Extra cases with fixed values (no random draws, so the rest of the sample stays the same):
    // competing pages that need different fixes, and searches that name a year.
    const fx = (q, path, clicks, impr, pos, pClicks, pImpr) => {
      const url = host + path, r = { q, p: url, clicks, impr, ctr: clicks / impr * 100, pos };
      QP.push(r);
      const mergeIn = (list, key, k, c, i, ps) => { const o = list.find(x => x[key] === k); if (o) { const im = o.impr + i; o.pos = (o.pos * o.impr + ps * i) / im; o.clicks += c; o.impr = im; o.ctr = o.clicks / im * 100; } else list.push({ [key]: k, clicks: c, impr: i, ctr: c / i * 100, pos: ps }); };
      mergeIn(Q, 'q', q, clicks, impr, pos); mergeIn(P, 'p', url.replace(/#.*/, ''), clicks, impr, pos);
      if (pImpr) { mergeIn(prevQ, 'q', q, pClicks, pImpr, pos + 0.5); mergeIn(prevP, 'p', url.replace(/#.*/, ''), pClicks, pImpr, pos + 0.5); }
    };
    // same page with an #anchor: counted as /reviews/best-hiking-boots
    fx('best hiking boots', '/reviews/best-hiking-boots#top-picks', 9, 240, 7.4, 8, 230);
    // a tag listing competing with the gear page: canonical
    fx('water filter for trekking', '/gear/water-filter', 38, 1900, 8.2, 41, 1850);
    fx('water filter for trekking', '/tag/water-filter', 14, 1300, 11.5, 12, 1200);
    fx('water filter tag', '/tag/water-filter', 1, 60, 14, 1, 55);
    // a near copy of a blog post: merge and 301
    fx('monsoon trekking tips', '/blog/monsoon-trek-tips', 22, 1500, 9.6, 25, 1450);
    fx('monsoon trekking tips list', '/blog/monsoon-trek-tips', 4, 300, 12, 4, 280);
    fx('monsoon trekking', '/blog/monsoon-trek-tips', 3, 200, 14, 3, 190);
    // two pages both in the top 3: watch, don't merge
    fx('hiking boots vs trail runners', '/gear/hiking-boots', 60, 900, 2.4, 55, 880);
    // searches that name a year: next year's are rising, the post's address still says 2026
    fx('best treks in india 2027', '/blog/best-treks-in-india-2026', 64, 3100, 6.8, 6, 420);
    fx('best treks in india 2025', '/blog/best-treks-in-india-2026', 9, 700, 9.5, 30, 1500);
    fx('best hiking boots 2027', '/reviews/best-hiking-boots', 31, 1700, 8.9, 2, 160);
    fx('kedarkantha trek 2027', '/trails/himalaya/kedarkantha-trek', 40, 1250, 5.2, 4, 210);
    fx('kedarkantha trek 2027 dates', '/trails/himalaya/kedarkantha-trek', 12, 520, 7.6, 0, 40);
    fx('valley of flowers 2027 opening date', '/trails/himalaya/valley-of-flowers', 18, 640, 6.1, 1, 70);
    Q.sort((a, b) => b.clicks - a.clicks); P.sort((a, b) => b.clicks - a.clicks);

    // daily series (90 days), totals ~= sum of pages + anonymised share
    const totalClicks = P.reduce((s, r) => s + r.clicks, 0) * 1.12;
    const totalImpr = P.reduce((s, r) => s + r.impr, 0) * 1.25;
    const end = new Date(); end.setDate(end.getDate() - 3);
    const C = [];
    let wsum = 0; const weights = [];
    for (let i = 0; i < 90; i++) {
      const dd = new Date(end); dd.setDate(end.getDate() - (89 - i));
      const dow = dd.getDay();
      const w = (0.85 + i / 90 * 0.3) * (dow === 0 || dow === 6 ? 1.18 : 1) * between(0.92, 1.08);
      weights.push([dd.toISOString().slice(0, 10), w]); wsum += w;
    }
    weights.forEach(([d, w]) => {
      const clicks = Math.round(totalClicks * w / wsum), impr = Math.round(totalImpr * w / wsum * between(0.95, 1.05));
      C.push({ d, clicks, impr, ctr: clicks / impr * 100, pos: between(11.5, 13.5) });
    });
    const Dev = [
      { d: 'MOBILE', clicks: Math.round(totalClicks * 0.71), impr: Math.round(totalImpr * 0.74) },
      { d: 'DESKTOP', clicks: Math.round(totalClicks * 0.26), impr: Math.round(totalImpr * 0.23) },
      { d: 'TABLET', clicks: Math.round(totalClicks * 0.03), impr: Math.round(totalImpr * 0.03) }
    ].map(r => ({ ...r, ctr: r.clicks / r.impr * 100, pos: 0 }));

    // countries: fixed shares, no random draws, so the rest of the sample stays the same
    const Countries = [['ind', 0.86, 0.80, 9.8], ['usa', 0.04, 0.07, 18.5], ['gbr', 0.02, 0.03, 16.9], ['are', 0.025, 0.03, 11.2], ['sgp', 0.015, 0.02, 12.6], ['can', 0.01, 0.015, 17.4], ['npl', 0.02, 0.015, 10.4]]
      .map(([d, c, i, pos]) => { const clicks = Math.round(totalClicks * c), impr = Math.round(totalImpr * i); return { d, clicks, impr, ctr: clicks / impr * 100, pos }; });

    const start = C[0].d, endD = C[C.length - 1].d;
    return { site: 'trailcraft.co', siteUrl: 'sc-domain:trailcraft.co', source: 'demo', start, end: endD, days: 90, Q, P, C, Dev, Countries, QP, prevQ, prevP };
  }

  // Sample changes on the fictional site, so the results ledger has something to show: one that clearly worked,
  // one smaller lift and one that did nothing. `ago` is days before the last day of data; `lift` is how much the
  // page's daily clicks rise after the change (spread over a week). The page's 90-day total stays the same.
  const SAMPLE_CHANGES = [
    { path: '/compare/hiking-boots-vs-trail-runners', ago: 56, lift: 0.55, title: 'Rewrote the title and added a comparison table', category: 'CTR', est: [20, 45] },
    { path: '/gear/hiking-boots', ago: 49, lift: 0.22, title: 'Added an FAQ section with FAQPage markup', category: 'AI & SERP features', est: [12, 30] },
    { path: '/guides/how-to-pack-a-backpack', ago: 42, lift: 0, title: 'Refreshed the intro and the date', category: 'Content', est: [8, 20] }
  ];
  const shiftDay = (s, n) => { const x = new Date(s + 'T00:00:00Z'); x.setUTCDate(x.getUTCDate() + n); return x.toISOString().slice(0, 10); };
  const sampleChanges = D => SAMPLE_CHANGES.map(c => ({ ...c, url: 'https://www.trailcraft.co' + c.path, date: shiftDay(D.end, -c.ago) }));

  // Daily clicks for one sample page: its 90-day total spread over the site's daily shape with fixed noise.
  // Sample data only (the site is fictional); real analyses get this from Search Console.
  function pageDaily(D, url) {
    const pg = (D.P || []).find(r => r.p === url); if (!pg) return [];
    let h = 0; for (let i = 0; i < url.length; i++) h = (h * 31 + url.charCodeAt(i)) | 0;
    const R = rng(h), C = D.C || [], tc = C.reduce((s, r) => s + r.clicks, 0) || 1, ti = C.reduce((s, r) => s + r.impr, 0) || 1;
    const ch = sampleChanges(D).find(c => c.url === url && c.lift);
    const lift = d => { if (!ch || d < ch.date) return 1; const k = Math.min(1, (Date.parse(d) - Date.parse(ch.date)) / (7 * 864e5)); return 1 + ch.lift * k; };
    // with a sample change, rescale so the page still adds up to its 90-day total
    const scale = ch ? tc / C.reduce((s, r) => s + r.clicks * lift(r.d), 0) : 1;
    return C.map(r => { const n = 0.75 + R() * 0.5, f = lift(r.d) * scale; const clicks = Math.max(0, Math.round(pg.clicks * r.clicks / tc * n * f)), impr = Math.max(clicks, Math.round(pg.impr * r.impr / ti * (0.9 + R() * 0.2) * (ch ? f : 1))); return { d: r.d, clicks, impr, ctr: impr ? clicks / impr * 100 : 0, pos: Math.max(1, pg.pos + (R() - 0.5) - (ch && r.d >= ch.date ? ch.lift * 3 : 0)) }; });
  }

  // brand vs other searches by day for the sample site: the period's brand share, drifting down a little over time
  function brandDaily(D, isBrand) {
    const Q = D.Q || [], tb = Q.filter(r => isBrand(r.q)), tc = Q.reduce((s, r) => s + r.clicks, 0) || 1;
    const share = tb.reduce((s, r) => s + r.clicks, 0) / tc, ish = tb.reduce((s, r) => s + r.impr, 0) / (Q.reduce((s, r) => s + r.impr, 0) || 1);
    const C = D.C || [], n = Math.max(1, C.length - 1);
    const brand = [], other = [];
    C.forEach((r, i) => { const k = share * (1.12 - 0.24 * i / n), ki = ish * (1.12 - 0.24 * i / n);
      brand.push({ d: r.d, clicks: Math.round(r.clicks * k), impr: Math.round(r.impr * ki) });
      other.push({ d: r.d, clicks: r.clicks - Math.round(r.clicks * k), impr: r.impr - Math.round(r.impr * ki) }); });
    return { brand, other };
  }

  // Longer history for the sample site (Content decay, Seasonal planner): rows for any date ranges up to 16 months
  // back. Trek and gear topics follow Indian seasons (winter treks, monsoon treks, summer Himalaya, spring), a few
  // pages slide over the last 14 weeks for different reasons, and one drops on a single day. The last 90 days stay
  // close to the sample's own totals. Sample data only: the site is fictional.
  const SEASON = {
    winter: [3.0, 1.8, 1.0, 0.8, 0.7, 0.6, 0.6, 0.6, 0.7, 1.2, 1.8, 2.6],
    monsoon: [0.5, 0.5, 0.5, 0.6, 0.9, 1.8, 3.0, 2.4, 1.3, 0.7, 0.5, 0.5],
    summer: [0.5, 0.5, 0.6, 0.8, 1.2, 2.0, 2.8, 2.6, 1.4, 0.7, 0.5, 0.5],
    spring: [0.7, 0.9, 1.6, 2.5, 2.6, 1.6, 0.8, 0.7, 0.8, 0.9, 0.8, 0.7]
  };
  const seasonOf = s => { s = String(s).replace(/-/g, ' ');
    return /kedarkantha|brahmatal|winter|down jacket/.test(s) ? 'winter' : /rajmachi|kalsubai|monsoon|rain jacket/.test(s) ? 'monsoon' : /valley of flowers|hampta/.test(s) ? 'summer' : /triund|altitude/.test(s) ? 'spring' : null; };
  // t runs from 0 to 1 over the last 98 days; before that a page is as it was
  const DECAY = {
    '/gear/hiking-boots': { kind: 'rank', k: 0.5 }, '/gear/trail-running-shoes': { kind: 'rank', k: 0.24 },
    '/compare/water-filter-vs-purification-tablets': { kind: 'ctr', k: 0.45 }, '/guides/how-to-waterproof-boots': { kind: 'demand', k: 0.4 },
    '/reviews/best-trail-running-shoes': { kind: 'lost', k: 0.6 }, '/blog/best-treks-in-india-2026': { kind: 'sudden', k: 0.5 },
    '/trails/northeast/dzukou-valley': { kind: 'grow', k: 0.4 }
  };
  function history(D, dim, ranges, pageUrl) {
    const end = D.end, t0 = Date.parse(shiftDay(end, -97) + 'T00:00:00Z');
    const pathOf = u => u.replace(/^https?:\/\/[^/]+/, '') || '/';
    const tOf = d => Math.max(0, Math.min(1, (Date.parse(d + 'T00:00:00Z') - t0) / (97 * 864e5)));
    const prof = (path, d) => {
      const x = DECAY[path], t = tOf(d); if (!x) return { c: 1, i: 1, dp: 0 };
      if (x.kind === 'rank') return { c: 1 - x.k * t, i: 1 - 0.15 * t, dp: 3.2 * x.k / 0.5 * t };
      if (x.kind === 'ctr') return { c: 1 - x.k * t, i: 1, dp: 0 };
      if (x.kind === 'demand') return { c: 1 - x.k * t, i: 1 - x.k * t, dp: 0 };
      if (x.kind === 'lost') return { c: 1 - x.k * t, i: 1 - x.k * t * 1.05, dp: 0.1 * t };
      if (x.kind === 'sudden') return t >= 0.55 ? { c: x.k, i: 0.6, dp: 0.5 } : { c: 1, i: 1, dp: 0 };
      return { c: 1 + x.k * t, i: 1 + x.k * t, dp: -t };
    };
    const sf = (key, d) => { const s = seasonOf(key); return s ? SEASON[s][+d.slice(5, 7) - 1] : 1; };
    // items: pages, searches, or one page's searches
    let items;
    if (dim === 'page') items = (D.P || []).map(r => ({ id: r.p, page: r.p, key: r.p, clicks: r.clicks, impr: r.impr, pos: r.pos }));
    else if (pageUrl) items = (D.QP || []).filter(r => r.p === pageUrl).map(r => ({ id: r.q, page: r.p, key: r.q + ' ' + r.p, clicks: r.clicks, impr: r.impr, pos: r.pos }));
    else { const tp = new Map(); (D.QP || []).forEach(r => { const o = tp.get(r.q); if (!o || r.impr > o.impr) tp.set(r.q, r); }); items = (D.Q || []).map(r => ({ id: r.q, page: tp.has(r.q) ? tp.get(r.q).p : null, key: r.q, clicks: r.clicks, impr: r.impr, pos: r.pos })); }
    const days90 = []; for (let i = 0; i < 90; i++) days90.push(shiftDay(end, -i));
    // scale so the last 90 days add up to the sample's own totals
    items.forEach(it => { it.path = it.page ? pathOf(it.page) : ''; it.s = seasonOf(it.key) ? it.key : it.path; it.norm = days90.reduce((a, d) => a + sf(it.s, d) * prof(it.path, d).c, 0) / 90 || 1; });
    return ranges.map(rg => {
      const rows = [];
      items.forEach(it => {
        const path = it.path, s = it.s, norm = it.norm;
        let h = 7; const id = it.id + '|' + rg.s; for (let i = 0; i < id.length; i++) h = (h * 31 + id.charCodeAt(i)) | 0;
        const R = rng(h);
        let clicks = 0, impr = 0, posW = 0;
        for (let d = rg.s; d <= rg.e && d <= end; d = shiftDay(d, 1)) {
          const f = sf(s, d), p = prof(path, d), n = 0.85 + R() * 0.3;
          const ci = it.clicks / 90 / norm * f * p.c * n, ii = it.impr / 90 / norm * f * p.i * (0.9 + R() * 0.2);
          clicks += ci; impr += ii; posW += (it.pos + p.dp) * ii;
        }
        clicks = Math.round(clicks); impr = Math.round(impr);
        if (impr < 1) return;
        const row = { clicks, impr: Math.max(impr, clicks), pos: posW / Math.max(1e-9, impr), ctr: impr ? clicks / impr * 100 : 0 };
        row[dim === 'page' ? 'p' : 'q'] = it.id; rows.push(row);
      });
      return { s: rg.s, e: rg.e, rows, trunc: false };
    });
  }

  window.CW_DEMO = { build, pageDaily, sampleChanges, brandDaily, history };
})();
