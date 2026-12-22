// Clickwise blog insights (#blog-insights). Pure functions: no DOM, no network, no storage.
// Finds the blog (folders named blog, guides, articles and so on, or the folders the owner picks), then reads its
// posts the way an editor would: which topics and which kinds of post earn clicks, what to write next, which
// questions to answer for AI answers, where to add internal links, and a status for every post.
// Search Console data only: no outside search volume, no page content. Estimates are clicks a month, never promises.
(function () {
  'use strict';
  const base = u => String(u || '').replace(/[?#].*$/, '');
  const pathOf = u => { try { return new URL(u).pathname || '/'; } catch (e) { return base(u).replace(/^https?:\/\/[^/]+/i, '') || '/'; } };
  const BLOG_NAMES = /^(blog|blogs|article|articles|news|insight|insights|guide|guides|resource|resources|learn|learning|post|posts|stories|story|magazine|journal|tips|how-to|knowledge|academy|library|tutorial|tutorials|advice|editorial|hub|read)$/i;
  const ARCHIVE = /\/(tag|tags|category|categories|author|authors|page|topics?|archive|feed|search)(\/|$)/i;

  // ── which folders are the blog ──
  function normFolder(s) {
    s = String(s || '').trim(); if (!s) return null;
    if (/^https?:\/\//i.test(s)) s = pathOf(s);
    s = '/' + s.replace(/^\/+|\/+$/g, '') + '/';
    return s === '//' ? null : s.toLowerCase();
  }
  function detectFolders(P) {
    const m = new Map();
    (P || []).forEach(r => {
      const segs = pathOf(r.p).toLowerCase().split('/').filter(Boolean);
      for (let i = 0; i < Math.min(2, segs.length - 1); i++) {
        if (!BLOG_NAMES.test(segs[i])) continue;
        const f = '/' + segs.slice(0, i + 1).join('/') + '/';
        const o = m.get(f) || { folder: f, pages: 0, clicks: 0, impr: 0 }; o.pages++; o.clicks += r.clicks || 0; o.impr += r.impr || 0; m.set(f, o);
        break;
      }
    });
    return [...m.values()].filter(o => o.pages >= 1).sort((a, b) => b.impr - a.impr);
  }
  const inFolders = (path, folders) => { const p = path.toLowerCase(); return folders.some(f => p.startsWith(f) && p.length > f.length); };
  const isArchive = (path, folders) => folders.some(f => path.toLowerCase().replace(/\/$/, '') + '/' === f) || ARCHIVE.test(path.slice(1).replace(/^[^/]+\//, '/'));

  // ── words ──
  const STOP = new Set(('a an the for and or to in of on at by with from is are am be was were how what why when where which who whom whose ' +
    'can could does do did should will would my your our me i you we it its this that these those best top near vs versus get use using ' +
    'list tips guide guides step steps beginners beginner way ways meaning example examples free online new latest about after before into than').split(' '));
  const words = q => String(q).toLowerCase().replace(/[^\p{L}\p{N}\s-]/gu, ' ').split(/[\s-]+/).filter(Boolean);
  const tokens = q => words(q).filter(w => !STOP.has(w) && !/^(19|20)\d\d$/.test(w) && !/^\d+$/.test(w) && w.length > 1);
  const stem = w => w.length > 4 ? w.replace(/(ies)$/, 'y').replace(/(ing|ers|er|es|s)$/, '') : w;
  function keys(q) {
    const t = tokens(q), out = new Set();
    for (let i = 0; i + 1 < t.length; i++) out.add(t[i] + ' ' + t[i + 1]);
    t.forEach(w => out.add(w));
    return [...out];
  }

  // ── kinds of post (formats) ──
  const FORMATS = [
    { id: 'howto', name: 'How-to guides', q: /\bhow (to|do|does|can|much|many|long)\b|\bstep by step\b/, slug: /(^|-)how-to-/ },
    { id: 'what', name: 'What is / meaning', q: /\b(what is|what are|what does|meaning|definition|full form|explained|stands for|introduction to)\b/, slug: /(^|-)(what-is|meaning|definition|explained)(-|$)/ },
    { id: 'best', name: 'Best / top lists', q: /\b(best|top \d+|top)\b/, slug: /(^|-)(best|top)(-|$)/ },
    { id: 'vs', name: 'Comparisons (vs)', q: /\b(vs|versus|compare|comparison|difference between|differences)\b/, slug: /(^|-)(vs|versus|comparison|difference)(-|$)/ },
    { id: 'tips', name: 'Tips & ideas', q: /\b(tips|ideas|ways to|hacks|tricks|mistakes|dos and donts)\b/, slug: /(^|-)(tips|ideas|ways|hacks|mistakes)(-|$)/ },
    { id: 'list', name: 'Lists & checklists', q: /\b(checklist|list|things to|examples|types of|questions)\b/, slug: /(^|-)(checklist|list|examples|types|questions)(-|$)/ },
    { id: 'guide', name: 'Beginner & complete guides', q: /\b(guide|beginners?|basics|tutorial|complete|for dummies|101)\b/, slug: /(^|-)(guide|beginners?|basics|tutorial|101)(-|$)/ },
    { id: 'template', name: 'Templates & samples', q: /\b(template|templates|format|sample|samples|pdf|download)\b/, slug: /(^|-)(template|format|sample)s?(-|$)/ },
    { id: 'money', name: 'Cost, price & salary', q: /\b(price|prices|cost|costs|salary|salaries|fees?|budget|cheap|cheapest|under \d+)\b/, slug: /(^|-)(price|cost|salary|fees|budget)(-|$)/ },
    { id: 'fresh', name: 'Dates, news & updates', q: /\b(20\d\d|latest|news|update|updates|dates?|result|results|notification|schedule|calendar|deadline)\b/, slug: /(^|-)(20\d\d|news|update|dates|result|notification|schedule)(-|$)/ },
    { id: 'question', name: 'Other questions', q: /^(what|why|can|is|are|does|do|should|which|when|where|who|will)\b/, slug: /^(what|why|can|is|are|does|should|which|when|where)-/ }
  ];
  const OTHER = { id: 'topic', name: 'Topic pages (no clear format)' };
  const QUESTION = /^(how|what|why|when|where|which|who|whom|whose|can|could|is|are|does|do|did|should|will|would)\b|\?$/;
  const INFO = /^(how|what|why|when|where|which|who|can|is|are|does|do|should)\b|\b(tips|ideas|guide|meaning|checklist|examples?|ways to|step by step|beginners?|difference between|explained|how to)\b/;
  const fmtOfQuery = q => FORMATS.find(f => f.q.test(String(q).toLowerCase())) || null;
  function formatOf(slug, qs) {
    const w = new Map();
    const s = slug.toLowerCase().split('/').filter(Boolean).pop() || '';
    FORMATS.forEach(f => { if (f.slug.test(s)) w.set(f.id, (w.get(f.id) || 0) + 1e9); });
    qs.forEach(r => { const f = fmtOfQuery(r.q); if (f) w.set(f.id, (w.get(f.id) || 0) + r.impr); });
    const tot = qs.reduce((a, r) => a + r.impr, 0);
    let best = null; w.forEach((v, k) => { if (!best || v > best[1]) best = [k, v]; });
    if (!best || (best[1] < 1e9 && best[1] < tot * 0.25)) return OTHER;
    return FORMATS.find(f => f.id === best[0]);
  }

  const median = a => { if (!a.length) return 0; const s = a.slice().sort((x, y) => x - y), m = s.length >> 1; return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2; };
  const pc = (a, b) => b ? (a - b) / b * 100 : null;
  const cap = s => String(s || '').replace(/^\w/, c => c.toUpperCase());

  // a working title for a post that targets one search, by format; never with a year, so it stays evergreen
  function titleIdea(q) {
    const s = String(q).toLowerCase().replace(/\b(19|20)\d\d\b/g, '').replace(/\s+/g, ' ').trim();
    const f = fmtOfQuery(s);
    const bare = s.replace(/^(how to|what is|what are|best|top)\s+/, '').replace(/(\s+(tips|list|lists|guide|ideas|checklist))+$/, '');
    if (!f) return cap(s) + ': a complete guide';
    switch (f.id) {
      case 'howto': return /^how to/.test(s) ? cap(s) + ': step-by-step guide' : cap(s) + ', explained step by step';
      case 'what': return /^what (is|are)/.test(s) ? cap(s) + '? Meaning, examples and tips' : cap(bare) + ': meaning and examples';
      case 'best': return 'Best ' + bare + ': tested picks and how to choose';
      case 'vs': return cap(s) + ': which one should you pick?';
      case 'tips': return cap(bare) + ' tips that actually work';
      case 'list': return cap(bare) + ': the full checklist';
      case 'guide': return cap(bare) + ': the complete beginner\'s guide';
      case 'template': return cap(bare) + ': free templates and samples';
      case 'money': return cap(s) + ': full breakdown and what affects it';
      case 'fresh': return cap(s) + ': latest updates';
      default: return cap(s) + '? A clear answer';
    }
  }

  // A: engine analysis, D: data. opt.folders: the owner's chosen blog folders (else detected).
  function analyse(A, D, opt) {
    opt = opt || {};
    A = A || {}; D = D || {};
    const isBrand = A.isBrand || (() => false);
    const days = A.days || D.days || 28, perMonth = 30 / Math.max(1, days);
    const at = p => { try { return (A.curve && A.curve.at(p)) || 0; } catch (e) { return 0; } };
    const P = A.P || D.P || [];
    const detected = detectFolders(P);
    const chosen = (opt.folders || []).map(normFolder).filter(Boolean);
    const folders = chosen.length ? chosen : detected.map(o => o.folder);
    const empty = { ready: true, folders, detected, chosen: !!chosen.length, posts: [], formats: [], topics: [], gaps: [], questions: [], links: [], lengths: [], summary: [], totals: null };
    if (!folders.length) return { ...empty, reason: 'no-folder' };

    // previous period, scaled to the same number of days
    const prevD = D.prevDays || days, f = D.prevP && D.prevP.length ? days / Math.max(1, prevD) : 0;
    const prevP = new Map(); (D.prevP || []).forEach(r => { const k = base(r.p); const o = prevP.get(k) || { clicks: 0, impr: 0 }; o.clicks += r.clicks * f; o.impr += r.impr * f; prevP.set(k, o); });

    // query × page rows, one per search and page whatever the #anchor or ?parameters
    const qpm = new Map();
    (D.QP || []).forEach(r => {
      if (!r || !r.q || isBrand(r.q)) return;
      const p = base(r.p), k = r.q + '\u0001' + p, o = qpm.get(k) || { q: r.q, p, clicks: 0, impr: 0, pw: 0 };
      o.clicks += r.clicks || 0; o.impr += r.impr || 0; o.pw += (r.pos || 0) * (r.impr || 0); qpm.set(k, o);
    });
    const QP = [...qpm.values()].map(o => ({ q: o.q, p: o.p, path: pathOf(o.p), clicks: o.clicks, impr: o.impr, ctr: o.impr ? o.clicks / o.impr * 100 : 0, pos: o.impr ? o.pw / o.impr : 0 }));
    const byPage = new Map(); QP.forEach(r => { const a = byPage.get(r.p) || []; a.push(r); byPage.set(r.p, a); });

    // posts
    const pm = new Map(); let archive = 0;
    P.forEach(r => {
      const path = pathOf(r.p); if (!inFolders(path, folders)) return;
      if (isArchive(path, folders)) { archive++; return; }
      const k = base(r.p), o = pm.get(k) || { p: k, path, clicks: 0, impr: 0, pw: 0 };
      o.clicks += r.clicks || 0; o.impr += r.impr || 0; o.pw += (r.pos || 0) * (r.impr || 0); pm.set(k, o);
    });
    if (!pm.size) return { ...empty, reason: 'no-posts', archive };
    const posts = [...pm.values()].map(o => {
      const qs = (byPage.get(o.p) || []).sort((a, b) => b.impr - a.impr);
      const pos = o.impr ? o.pw / o.impr : 0, ctr = o.impr ? o.clicks / o.impr * 100 : 0;
      const pv = prevP.get(o.p);
      return { p: o.p, path: o.path, clicks: o.clicks, impr: o.impr, ctr, pos, exp: at(pos), qs, nq: qs.length, top: qs[0] ? qs[0].q : '',
        pClicks: pv ? pv.clicks : (f ? 0 : null), change: f ? pc(o.clicks, pv ? pv.clicks : 0) : null, format: formatOf(o.path, qs) };
    });
    const tot = { posts: posts.length, clicks: 0, impr: 0, pw: 0 };
    posts.forEach(r => { tot.clicks += r.clicks; tot.impr += r.impr; tot.pw += r.pos * r.impr; });
    tot.ctr = tot.impr ? tot.clicks / tot.impr * 100 : 0; tot.pos = tot.impr ? tot.pw / tot.impr : 0;
    tot.perPost = tot.clicks / posts.length; tot.imprPerPost = tot.impr / posts.length;
    const site = A.site || {};
    tot.share = site.clicks ? tot.clicks / site.clicks * 100 : null;
    tot.pClicks = f ? posts.reduce((a, r) => a + (r.pClicks || 0), 0) : null;
    tot.change = f ? pc(tot.clicks, tot.pClicks) : null;
    tot.archive = archive;
    // how concentrated the clicks are
    const sorted = posts.slice().sort((a, b) => b.clicks - a.clicks);
    const topN = Math.max(1, Math.ceil(posts.length * 0.2));
    tot.topN = topN; tot.topShare = tot.clicks ? sorted.slice(0, topN).reduce((a, r) => a + r.clicks, 0) / tot.clicks * 100 : 0;
    tot.noClicks = posts.filter(r => r.clicks < 1).length;
    const medClicks = median(posts.map(r => r.clicks)), medImpr = median(posts.map(r => r.impr));
    const starCut = sorted[topN - 1] ? sorted[topN - 1].clicks : 0;

    // clicks a month a query could add at a target position (never below what it gets now)
    const gainAt = (r, tgt) => Math.max(0, r.impr * (at(Math.min(r.pos, tgt)) - r.ctr) / 100 * perMonth);

    // ── topics: posts grouped by the phrase their searches share with other posts ──
    const local = new Map(), df = new Map(), gw = new Map();
    posts.forEach(r => {
      const w = new Map();
      r.qs.slice(0, 15).forEach(x => keys(x.q).forEach(k => w.set(k, (w.get(k) || 0) + x.impr)));
      keys(r.path.split('/').filter(Boolean).pop().replace(/-/g, ' ')).forEach(k => w.set(k, (w.get(k) || 0) + Math.max(1, r.impr * 0.05)));
      local.set(r.p, w);
      r.own = new Set(keys(r.path.split('/').filter(Boolean).pop().replace(/-/g, ' ')).concat(...r.qs.slice(0, 3).map(x => keys(x.q))));
      w.forEach((v, k) => { df.set(k, (df.get(k) || 0) + 1); gw.set(k, (gw.get(k) || 0) + v); });
    });
    const score = k => (gw.get(k) || 0) * (k.includes(' ') ? 1.6 : 1);
    const shared = k => (df.get(k) || 0) >= 2 && (df.get(k) || 0) <= Math.max(2, posts.length * 0.6);
    posts.forEach(r => {
      const w = local.get(r.p); let best = null;
      w.forEach((v, k) => { if (!shared(k) || !r.own.has(k) || v < r.impr * 0.2) return; if (!best || score(k) > score(best)) best = k; });
      if (!best) w.forEach((v, k) => { if (k.includes(' ') && (!best || v > w.get(best))) best = k; });
      if (!best) w.forEach((v, k) => { if (!best || v > w.get(best)) best = k; });
      r.topicKey = best || (r.top ? tokens(r.top).slice(0, 2).join(' ') : r.path);
    });
    const T = new Map();
    posts.forEach(r => {
      const o = T.get(r.topicKey) || { key: r.topicKey, posts: [], clicks: 0, impr: 0, pw: 0, pClicks: 0, gain: 0, qs: [] };
      o.posts.push(r); o.clicks += r.clicks; o.impr += r.impr; o.pw += r.pos * r.impr; o.pClicks += r.pClicks || 0;
      r.qs.forEach(x => { o.qs.push(x); o.gain += gainAt(x, x.pos <= 10 ? 3 : 8); });
      T.set(r.topicKey, o);
    });
    const topics = [...T.values()].map(o => {
      const n = o.posts.length, pos = o.impr ? o.pw / o.impr : 0, ctr = o.impr ? o.clicks / o.impr * 100 : 0, perPost = o.clicks / n, imprPerPost = o.impr / n;
      const exp = at(pos), change = f ? pc(o.clicks, o.pClicks) : null;
      const topQ = o.qs.slice().sort((a, b) => b.impr - a.impr);
      let verdict, why, act;
      if (perPost >= tot.perPost * 1.3 && pos <= 10) { verdict = 'win'; why = `Earns ${(perPost / Math.max(0.01, tot.perPost)).toFixed(1)}× the clicks per post of your blog average.`; act = 'Write more posts on this topic and link them to each other.'; }
      else if (imprPerPost >= tot.imprPerPost && pos > 10) { verdict = 'demand'; why = `Plenty of impressions, but it sits at position ${pos.toFixed(1)}.`; act = 'Rework the main post (depth, headings for each search, FAQ) or write a stronger one, then link to it.'; }
      else if (pos <= 10 && exp && ctr < exp * 0.7 && o.impr >= tot.imprPerPost * 0.5) { verdict = 'ctr'; why = `On page one, but CTR is ${ctr.toFixed(1)}% against about ${exp.toFixed(1)}% usual at that position.`; act = 'Rewrite the titles and meta descriptions around the top searches.'; }
      else if (change != null && change >= 20 && o.clicks >= 10) { verdict = 'rising'; why = `Clicks are up ${change.toFixed(0)}% on the previous period.`; act = 'Add a follow-up post while demand is growing.'; }
      else if (perPost < tot.perPost * 0.5) { verdict = 'weak'; why = 'Few clicks per post and no sign of a big search demand.'; act = 'Do not write more here until the posts you have get traffic.'; }
      else { verdict = 'steady'; why = 'Close to your blog average.'; act = 'Keep it updated; add posts only for searches it does not cover yet.'; }
      return { key: o.key, label: n > 1 ? o.key : (topQ[0] ? topQ[0].q : o.key), posts: o.posts.sort((a, b) => b.clicks - a.clicks), n, clicks: o.clicks, impr: o.impr, ctr, pos, exp, perPost, imprPerPost,
        change, gain: Math.round(o.gain), nq: o.qs.length, top: topQ.slice(0, 5).map(x => x.q), verdict, why, act, share: tot.clicks ? o.clicks / tot.clicks * 100 : 0 };
    }).sort((a, b) => b.clicks - a.clicks || b.impr - a.impr);

    // ── formats: which kind of post works ──
    const FM = new Map();
    posts.forEach(r => { const k = r.format.id, o = FM.get(k) || { id: k, name: r.format.name, posts: [], clicks: 0, impr: 0, pw: 0, pClicks: 0 }; o.posts.push(r); o.clicks += r.clicks; o.impr += r.impr; o.pw += r.pos * r.impr; o.pClicks += r.pClicks || 0; FM.set(k, o); });
    const formats = [...FM.values()].map(o => {
      const n = o.posts.length, pos = o.impr ? o.pw / o.impr : 0, ctr = o.impr ? o.clicks / o.impr * 100 : 0, perPost = o.clicks / n, ratio = tot.perPost ? perPost / tot.perPost : 0;
      const med = median(o.posts.map(r => r.clicks)), hit = o.posts.filter(r => r.clicks >= Math.max(1, medClicks)).length / n * 100;
      let verdict;
      if (ratio >= 1.3 && n >= 2) verdict = 'win'; else if (ratio >= 1.3) verdict = 'promising';
      else if (o.impr / n >= tot.imprPerPost && pos > 10) verdict = 'demand'; else if (ratio < 0.6) verdict = 'weak'; else verdict = 'steady';
      return { id: o.id, name: o.name, n, clicks: o.clicks, impr: o.impr, ctr, pos, exp: at(pos), perPost, median: med, ratio, hit, verdict, change: f ? pc(o.clicks, o.pClicks) : null, share: tot.clicks ? o.clicks / tot.clicks * 100 : 0, examples: o.posts.sort((a, b) => b.clicks - a.clicks).slice(0, 3).map(r => r.path) };
    }).sort((a, b) => b.perPost - a.perPost);

    // ── every post: a status and one next step ──
    posts.forEach(r => {
      const lost = r.pClicks != null && r.pClicks > r.clicks ? r.pClicks - r.clicks : 0;
      r.gain = Math.round(r.qs.reduce((a, x) => a + gainAt(x, x.pos <= 10 ? 3 : 8), 0));
      if (r.change != null && r.change <= -30 && lost >= 10) { r.status = 'fading'; r.next = `Lost about ${Math.round(lost)} clicks on the previous period. Refresh facts and examples, recheck the searches it lost.`; r.link = '#content-decay'; }
      else if (r.clicks >= starCut && r.clicks > 0 && r.pos <= 5) { r.status = 'star'; r.next = 'A top post. Keep it fresh, and link from it to newer posts on the same topic.'; }
      else if (r.change != null && r.change >= 30 && r.clicks - (r.pClicks || 0) >= 10) { r.status = 'rising'; r.next = 'Gaining clicks. Add internal links to it and a related follow-up post.'; }
      else if (r.pos <= 10 && r.exp && r.ctr < r.exp * 0.7 && r.impr >= medImpr * 0.5) { r.status = 'ctr'; r.next = `Ranks on page one but CTR is ${r.ctr.toFixed(1)}% against about ${r.exp.toFixed(1)}%. Rewrite the title and meta around “${r.top}”.`; r.link = '#fix?page=' + encodeURIComponent(r.p) + (r.top ? '&q=' + encodeURIComponent(r.top) : ''); }
      else if (r.pos > 7 && r.pos <= 20 && r.impr >= medImpr * 0.5) { r.status = 'near'; r.next = `Position ${r.pos.toFixed(1)}. Cover the searches it shows for with their own headings, add an FAQ and link to it from your top posts.`; }
      else if (r.impr >= Math.max(100, medImpr) && r.clicks <= Math.max(1, r.impr * 0.002)) { r.status = 'dead'; r.next = 'Seen but almost never clicked. Check that the post answers what people search, or merge it into a stronger post with a 301.'; }
      else if (r.impr < Math.max(30, medImpr * 0.1)) { r.status = 'quiet'; r.next = 'Hardly shown in search. Merge it into a related post, or rework it around one clear search.'; }
      else { r.status = 'steady'; r.next = 'Doing fine. Update it once a year and keep the links to it.'; }
      r.topic = (T.get(r.topicKey) && topics.find(t => t.key === r.topicKey).label) || r.topicKey;
    });

    // ── write next: searches the blog could win with a new or stronger post ──
    const blogSet = new Set(posts.map(r => r.p));
    const minImpr = Math.max(30, Math.round(30 / perMonth));
    const bestPage = new Map();
    QP.forEach(r => { const o = bestPage.get(r.q); if (!o || r.impr > o.impr) bestPage.set(r.q, r); });
    const qRows = [...bestPage.values()].map(r => {
      const all = QP.filter(x => x.q === r.q); const impr = all.reduce((a, x) => a + x.impr, 0), clicks = all.reduce((a, x) => a + x.clicks, 0);
      const pos = impr ? all.reduce((a, x) => a + x.pos * x.impr, 0) / impr : 0, ctr = impr ? clicks / impr * 100 : 0;
      return { q: r.q, p: r.p, path: r.path, clicks, impr, ctr, pos, blog: blogSet.has(r.p) };
    });
    const slugCover = (q, path) => { const t = tokens(q).map(stem); if (!t.length) return 1; const s = path.toLowerCase(); return t.filter(w => s.includes(w)).length / t.length; };
    const gapRows = [];
    qRows.forEach(r => {
      if (r.impr < minImpr) return;
      const info = INFO.test(r.q.toLowerCase());
      let kind = null;
      if (r.blog && r.pos > 15) kind = slugCover(r.q, r.path) < 0.5 ? 'new' : 'expand';
      else if (!r.blog && info && r.pos > 8) kind = 'nopost';
      if (!kind) return;
      const gain = Math.max(0, r.impr * at(5) / 100 * perMonth - r.clicks * perMonth);
      gapRows.push({ ...r, kind, gain });
    });
    // one idea per topic: group by the strongest shared two-word phrase
    const gk = new Map(); gapRows.forEach(r => keys(r.q).forEach(k => gk.set(k, (gk.get(k) || 0) + r.impr)));
    const G = new Map();
    gapRows.sort((a, b) => b.impr - a.impr).forEach(r => {
      const ks = keys(r.q).filter(k => k.includes(' ')); const k = (ks.length ? ks : keys(r.q)).reduce((b, c) => (gk.get(c) || 0) > (gk.get(b) || 0) ? c : b, (ks.length ? ks : keys(r.q))[0] || r.q);
      const o = G.get(k) || { key: k, rows: [], impr: 0, clicks: 0, gain: 0 }; o.rows.push(r); o.impr += r.impr; o.clicks += r.clicks; o.gain += r.gain; G.set(k, o);
    });
    const gaps = [...G.values()].map(o => {
      const lead = o.rows[0], kinds = new Set(o.rows.map(r => r.kind));
      const kind = kinds.has('new') || kinds.has('nopost') ? (kinds.has('nopost') && !kinds.has('new') ? 'nopost' : 'new') : 'expand';
      const what = kind === 'expand' ? `Expand ${lead.path}: add a section for each of these searches and make the title match the main one.`
        : kind === 'nopost' ? `Write a blog post that answers it. Today ${lead.path} shows for it at position ${lead.pos.toFixed(1)}; link the new post to that page.`
          : `Write a dedicated post. ${lead.path} only touches it (position ${lead.pos.toFixed(1)}), so link the new post from there.`;
      return { key: o.key, q: lead.q, p: lead.p, path: lead.path, pos: lead.pos, impr: o.impr, clicks: o.clicks, gain: Math.round(o.gain), n: o.rows.length, kind, title: kind === 'expand' ? 'New section: ' + cap(String(lead.q).replace(/\b(19|20)\d\d\b/g, '').replace(/\s+/g, ' ').trim()) : titleIdea(lead.q), what, also: o.rows.slice(1, 6).map(r => r.q), format: (fmtOfQuery(lead.q) || OTHER).name };
    }).sort((a, b) => b.gain - a.gain || b.impr - a.impr).slice(0, 60);

    // ── questions people ask: ready-made answers for AI answers and featured snippets ──
    const questions = qRows.filter(r => r.blog && QUESTION.test(r.q.toLowerCase()) && r.impr >= Math.max(10, minImpr / 3)).map(r => {
      let act, tier;
      if (r.pos <= 5) { tier = 'answer'; act = 'Put this question as an H2 and answer it in the first 40–60 words under it, then add FAQPage schema. Posts in the top 5 are the ones AI answers quote.'; }
      else if (r.pos <= 15) { tier = 'push'; act = 'Add an H2 with this exact question and a short direct answer, and link to the post from a top post with the question as the link text.'; }
      else { tier = 'write'; act = 'The post barely covers it. Answer it properly in its own section, or write a short post just for it.'; }
      return { ...r, tier, act };
    }).sort((a, b) => b.impr - a.impr);

    // ── internal links: from the post that already wins a topic to its posts that are close ──
    const links = [];
    topics.forEach(t => {
      if (t.n < 2) return;
      const hub = t.posts[0].pos <= 20 ? t.posts[0] : (t.posts.find(r => r.pos <= 10 && r.clicks > 0) || t.posts[0]);
      t.posts.forEach(r => {
        if (r === hub || r.pos <= 3 || r.pos > 25 || r.impr < Math.max(20, medImpr * 0.2)) return;
        const anchor = (r.qs.find(x => x.pos > 3) || r.qs[0] || { q: r.top }).q;
        links.push({ from: hub.p, fromPath: hub.path, to: r.p, path: r.path, p: r.p, anchor, pos: r.pos, impr: r.impr, topic: t.label, gain: Math.round(r.qs.reduce((a, x) => a + gainAt(x, Math.max(3, x.pos - 3)), 0)) });
      });
    });
    // the strongest posts overall can also lift weak posts with no hub of their own
    const stars = posts.filter(r => r.status === 'star');
    posts.filter(r => r.status === 'near' && !links.some(l => l.to === r.p)).forEach(r => {
      const hub = stars.find(s => s.p !== r.p && s.format.id === r.format.id) || stars.find(s => s.p !== r.p); if (!hub) return;
      links.push({ from: hub.p, fromPath: hub.path, to: r.p, path: r.path, p: r.p, anchor: r.top, pos: r.pos, impr: r.impr, topic: r.topic, gain: Math.round(r.qs.reduce((a, x) => a + gainAt(x, Math.max(3, x.pos - 3)), 0)) });
    });
    links.sort((a, b) => b.gain - a.gain || b.impr - a.impr);

    // ── long or short searches: does the long tail work for this blog ──
    const LB = [['1–2 words', 1, 2], ['3–4 words', 3, 4], ['5–6 words', 5, 6], ['7+ words', 7, 99]];
    const blogQ = qRows.filter(r => r.blog);
    const lengths = LB.map(([name, lo, hi]) => { const m = blogQ.filter(r => { const n = words(r.q).length; return n >= lo && n <= hi; }); const c = m.reduce((a, r) => a + r.clicks, 0), im = m.reduce((a, r) => a + r.impr, 0); return { name, n: m.length, clicks: c, impr: im, ctr: im ? c / im * 100 : 0, pos: im ? m.reduce((a, r) => a + r.pos * r.impr, 0) / im : 0, share: tot.clicks ? c / Math.max(1, blogQ.reduce((a, r) => a + r.clicks, 0)) * 100 : 0 }; }).filter(r => r.n);

    // ── what it adds up to, in plain words ──
    const summary = [];
    const fWin = formats.filter(x => x.n >= 2 && x.id !== 'topic').sort((a, b) => b.perPost - a.perPost)[0];
    const fLow = formats.filter(x => x.n >= 2 && x !== fWin).sort((a, b) => a.perPost - b.perPost)[0];
    if (fWin && fWin.ratio >= 1.1) summary.push({ tone: 'win', text: `${fWin.name} work best for you: ${Math.round(fWin.perPost)} clicks per post, ${fWin.ratio.toFixed(1)}× your blog average across ${fWin.n} posts. Write more of these.`, link: '#blog-insights?s=formats' });
    const fOne = !fWin || fWin.ratio < 1.1 ? formats.filter(x => x.n === 1 && x.id !== 'topic' && x.ratio >= 1.5).sort((a, b) => b.ratio - a.ratio)[0] : null;
    if (fOne) summary.push({ tone: 'win', text: `Your one ${fOne.name.toLowerCase()} post earns ${fOne.ratio.toFixed(1)}× your blog average (${Math.round(fOne.perPost)} clicks). Try two or three more of that kind.`, link: '#blog-insights?s=formats' });
    const tWin = topics.filter(t => t.verdict === 'win').sort((a, b) => b.clicks - a.clicks)[0] || topics.filter(t => t.pos <= 10).sort((a, b) => b.perPost - a.perPost)[0];
    if (tWin && tWin.clicks > 0) summary.push({ tone: 'win', text: `Your strongest topic is “${tWin.label}”: ${Math.round(tWin.clicks)} clicks from ${tWin.n} post${tWin.n > 1 ? 's' : ''} at position ${tWin.pos.toFixed(1)}. Similar posts here have the best odds.`, link: '#blog-insights?s=topics' });
    const tDem = topics.filter(t => t.verdict === 'demand').sort((a, b) => b.gain - a.gain)[0];
    if (tDem) summary.push({ tone: 'opp', text: `“${tDem.label}” gets ${Math.round(tDem.impr * perMonth).toLocaleString('en-US')} impressions a month but sits at position ${tDem.pos.toFixed(1)}. A stronger post could add up to ${tDem.gain.toLocaleString('en-US')} clicks a month.`, link: '#blog-insights?s=topics' });
    const gNew = gaps.find(g => g.kind !== 'expand'), gExp = gaps.find(g => g.kind === 'expand');
    if (gNew) summary.push({ tone: 'opp', text: `Write next: “${gNew.title}”. Searches like “${gNew.q}” show ${Math.round(gNew.impr * perMonth).toLocaleString('en-US')} times a month and no post of yours ranks well for them (about ${gNew.gain.toLocaleString('en-US')} clicks a month at position 5).`, link: '#blog-insights?s=write' });
    if (gExp && (!gNew || gExp.gain > gNew.gain)) summary.push({ tone: 'opp', text: `Expand ${gExp.path}: searches like “${gExp.q}” show ${Math.round(gExp.impr * perMonth).toLocaleString('en-US')} times a month but it ranks ${gExp.pos.toFixed(0)}. A section for them could add about ${gExp.gain.toLocaleString('en-US')} clicks a month.`, link: '#blog-insights?s=write' });
    const qa = questions.filter(r => r.tier === 'answer').length;
    if (questions.length) summary.push({ tone: 'opp', text: `${questions.length} question searches reach your posts${qa ? `, ${qa} of them in the top 5` : ''}. Short direct answers under question headings help them get quoted in AI answers.`, link: '#blog-insights?s=questions' });
    if (posts.length >= 5) summary.push({ tone: 'info', text: `${tot.topN} post${tot.topN > 1 ? 's' : ''} (the top 20%) bring ${tot.topShare.toFixed(0)}% of your blog clicks${tot.noClicks ? `, and ${tot.noClicks} post${tot.noClicks > 1 ? 's' : ''} got no clicks at all` : ''}.`, link: '#blog-insights?s=posts' });
    if (fLow && fWin && fLow.ratio < 0.6) summary.push({ tone: 'risk', text: `${fLow.name} earn only ${Math.round(fLow.perPost)} clicks per post. Fix or merge the ones you have before writing more.`, link: '#blog-insights?s=formats' });
    const long = lengths.find(r => r.name === '5–6 words'), short = lengths.find(r => r.name === '1–2 words');
    if (long && short && long.ctr > short.ctr * 1.3 && long.clicks > 0) summary.push({ tone: 'info', text: `Specific searches of 5–6 words click ${(long.ctr / Math.max(0.01, short.ctr)).toFixed(1)}× better than 1–2 word ones. Narrow, specific post titles suit your blog.`, link: '#blog-insights?s=length' });

    tot.monthly = Math.round(tot.clicks * perMonth);
    return { ready: true, folders, detected, chosen: !!chosen.length, posts: posts.sort((a, b) => b.clicks - a.clicks), formats, topics, gaps, questions, links: links.slice(0, 60), lengths, summary, totals: tot, perMonth, hasPrev: !!f };
  }

  function summaryText(R, site) {
    const L = [`Blog insights${site ? ' for ' + site : ''}`, ''];
    if (R.totals) L.push(`${R.totals.posts} posts, ${Math.round(R.totals.clicks)} clicks, average position ${R.totals.pos.toFixed(1)}.`, '');
    R.summary.forEach(s => L.push('- ' + s.text));
    return L.join('\n');
  }

  window.CW_BLOG = { analyse, detectFolders, normFolder, formatOf, titleIdea, summaryText, FORMATS };
})();
