// Clickwise ready-to-paste fixes and missing words. Pure functions: no DOM, no network, no storage.
// Everything is built from the searches Search Console reports for a page (query × page rows). Template drafts
// only reuse those searches' own words; anything a template cannot know is left in [square brackets] for the
// owner. AI drafts (written in the view by Chrome's built-in AI or the user's own Gemini key) get the same
// searches and, when it could be read, the page's own text, and are told to bracket any fact they were not given.
(function () {
  'use strict';
  const LIMITS = { titleMin: 30, titleMax: 60, metaMin: 120, metaMax: 160, faqMin: 40, faqMax: 60 };
  const STOP = new Set('a an the and or of for to in on at by with from into is are was be been do does did can could should would will i me my we our you your it its this that these those there here what which who whom whose when where why how vs versus near'.split(' '));
  const QWORD = /^(how|what|why|when|where|which|who|can|is|are|does|do|should|will|was|were)\b/i;

  // same page whatever the protocol, www, case of the host or trailing slash
  function normUrl(u) {
    const s = String(u || '').trim();
    try { const x = new URL(s); return (x.hostname.replace(/^www\./, '') + x.pathname.replace(/\/+$/, '') + x.search).toLowerCase(); }
    catch (e) { return s.replace(/^https?:\/\//i, '').replace(/^www\./i, '').replace(/\/+$/, '').toLowerCase(); }
  }
  const stem = w => w.length > 4 && w.endsWith('ies') ? w.slice(0, -3) + 'y' : w.length > 3 && w.endsWith('s') && !/(ss|us|is)$/.test(w) ? w.slice(0, -1) : w;
  const split = s => String(s || '').toLowerCase().normalize('NFC').replace(/[’']/g, '').replace(/[^\p{L}\p{N}]+/gu, ' ').trim().split(' ').filter(Boolean);
  // the words of a search that matter: no filler words, no single letters, no brand words
  function terms(q, isBrandWord) {
    const out = [];
    split(q).forEach(w => { if (w.length < 2 || STOP.has(w) || (isBrandWord && isBrandWord(w))) return; if (!out.includes(w)) out.push(w); });
    return out;
  }
  const cap = s => String(s || '').replace(/(^|\s)(\p{L})/gu, (m, a, b) => a + b.toUpperCase());
  const first = s => { s = String(s || '').trim(); return s ? s[0].toUpperCase() + s.slice(1) : s; };
  const wordCount = s => String(s || '').trim().split(/\s+/).filter(Boolean).length;
  const cut = (s, n) => { s = String(s || '').trim(); if (s.length <= n) return s; const t = s.slice(0, n + 1); const i = t.lastIndexOf(' '); return (i > n * 0.6 ? t.slice(0, i) : s.slice(0, n)).replace(/[\s,;:–-]+$/, ''); };
  const listText = a => a.length <= 1 ? (a[0] || '') : a.slice(0, -1).join(', ') + ' and ' + a[a.length - 1];

  // The page's searches, most impressions first, brand searches left out. QP rows: { q, p, clicks, impr, pos }.
  function pageQueries(D, url, opt) {
    opt = opt || {};
    const isBrand = opt.isBrand || (() => false), key = normUrl(url), by = new Map();
    (D && D.QP || []).forEach(r => {
      if (!r || !r.q || normUrl(r.p) !== key || isBrand(r.q)) return;
      const o = by.get(r.q) || { q: r.q, clicks: 0, impr: 0, posW: 0 };
      o.clicks += r.clicks || 0; o.impr += r.impr || 0; o.posW += (r.pos || 0) * (r.impr || 0);
      by.set(r.q, o);
    });
    return [...by.values()].map(o => ({ q: o.q, clicks: o.clicks, impr: o.impr, pos: o.impr ? o.posW / o.impr : null }))
      .sort((a, b) => b.impr - a.impr || b.clicks - a.clicks).slice(0, opt.n || 12);
  }

  // ── reading a page ──
  const ENT = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ', '#39': "'", rsquo: '’', lsquo: '‘', ndash: '–', mdash: '—', hellip: '…' };
  const decode = s => String(s || '').replace(/&(#x[0-9a-f]+|#\d+|[a-z0-9]+);/gi, (m, e) => {
    if (e[0] === '#') { const n = e[1] === 'x' || e[1] === 'X' ? parseInt(e.slice(2), 16) : parseInt(e.slice(1), 10); return isFinite(n) && n > 0 && n < 0x110000 ? String.fromCodePoint(n) : ' '; }
    return ENT[e.toLowerCase()] != null ? ENT[e.toLowerCase()] : m;
  });
  const clean = s => decode(String(s || '').replace(/<[^>]*>/g, ' ')).replace(/\s+/g, ' ').trim();
  // HTML → { title, meta, headings, text }. Scripts, styles and comments are dropped; nothing is run.
  function textFromHtml(html) {
    const h = String(html || '').slice(0, 2e6).replace(/<!--[\s\S]*?-->/g, ' ').replace(/<(script|style|noscript|svg|template|iframe)\b[\s\S]*?<\/\1\s*>/gi, ' ');
    const tm = h.match(/<title\b[^>]*>([\s\S]*?)<\/title\s*>/i);
    let meta = '';
    (h.match(/<meta\b[^>]*>/gi) || []).some(t => { if (!/name\s*=\s*["']?description["']?/i.test(t)) return false; const c = t.match(/content\s*=\s*("([^"]*)"|'([^']*)')/i); meta = c ? decode(c[2] != null ? c[2] : c[3]).trim() : ''; return true; });
    const headings = []; h.replace(/<h([1-3])\b[^>]*>([\s\S]*?)<\/h\1\s*>/gi, (m, l, t) => { const x = clean(t); if (x) headings.push({ level: +l, text: x }); return m; });
    const bm = h.match(/<body\b[^>]*>([\s\S]*)<\/body\s*>/i);
    const text = clean(bm ? bm[1] : h.replace(/<head\b[\s\S]*?<\/head\s*>/i, ' '));
    return { title: tm ? clean(tm[1]) : '', meta, headings, text };
  }
  // the page's address as words, for when the page itself cannot be read
  const addressWords = url => { let p = String(url || ''); try { p = new URL(p).pathname; } catch (e) { } return split(decodeURIComponent(p.replace(/\.(html?|php|aspx?)$/i, ''))).join(' '); };

  // ── missing words ──
  // queries: from pageQueries. page: { title, meta, headings, text } (any may be empty). Returns, per search, the
  // words the page never uses, and the words missing most often, weighted by the searches' impressions.
  function missing(queries, page, opt) {
    opt = opt || {};
    const hayTxt = [page && page.title, page && page.meta, ...(page && page.headings || []).map(x => x.text || x), page && page.text].filter(Boolean).join(' ');
    const hay = new Set(); split(hayTxt).forEach(w => { hay.add(w); hay.add(stem(w)); });
    const has = w => hay.has(w) || hay.has(stem(w));
    const byW = new Map(), rows = [];
    let imprAll = 0, imprCovered = 0;
    (queries || []).forEach(r => {
      const t = terms(r.q, opt.isBrandWord);
      if (!t.length) return;
      const miss = t.filter(w => !has(w));
      imprAll += r.impr || 0; if (!miss.length) imprCovered += r.impr || 0;
      rows.push({ q: r.q, impr: r.impr || 0, pos: r.pos, words: t, missing: miss, none: miss.length === t.length });
      miss.forEach(w => { const o = byW.get(w) || { w, impr: 0, n: 0, queries: [] }; o.impr += r.impr || 0; o.n++; if (o.queries.length < 3) o.queries.push(r.q); byW.set(w, o); });
    });
    return {
      queries: rows, words: [...byW.values()].sort((a, b) => b.impr - a.impr || b.n - a.n),
      covered: rows.filter(r => !r.missing.length).length, total: rows.length,
      coveredShare: imprAll ? imprCovered / imprAll : null, empty: !hayTxt.trim()
    };
  }
  // The short brief shown per page. Lines are plain text so they can be copied as they are.
  function brief(m, opt) {
    opt = opt || {};
    if (!m || !m.total) return ['No searches with impressions for this page in the loaded data.'];
    const out = [];
    const ws = m.words.slice(0, opt.words || 8).map(x => x.w);
    if (!ws.length) out.push(`The page already uses every word of its ${m.total} top searches.`);
    else out.push(`Add these words where they read naturally (title, a heading or the first paragraph): ${ws.join(', ')}.`);
    const none = m.queries.filter(r => r.none).slice(0, opt.none || 4);
    if (none.length) out.push(`Searches the page never mentions: ${none.map(r => '“' + r.q + '”').join(', ')}. Give each a heading or an FAQ answer.`);
    const part = m.queries.filter(r => r.missing.length && !r.none).slice(0, 3);
    if (part.length) out.push(`Partly covered: ${part.map(r => `“${r.q}” (missing ${r.missing.join(', ')})`).join('; ')}.`);
    out.push(`Fully covered: ${m.covered} of ${m.total} searches${m.coveredShare != null ? ` (${Math.round(m.coveredShare * 100)}% of their impressions)` : ''}.`);
    return out;
  }

  // ── template drafts (no AI) ──
  const brandOf = site => { const h = (typeof site === 'string' ? site : '').replace(/^sc-domain:/, '').replace(/^https?:\/\//, '').replace(/^www\./, '').split(/[/.]/)[0]; return h ? cap(h.replace(/[-_]+/g, ' ')) : ''; };
  const isQuestion = q => QWORD.test(String(q || '').trim());
  // ctx: { queries, site, query (the action's own search, optional) }
  function templateDraft(ctx) {
    const qs = (ctx.queries || []).map(r => r.q);
    if (ctx.query && !qs.includes(ctx.query)) qs.unshift(ctx.query);
    const top = ctx.query || qs[0];
    if (!top) return null;
    const brand = brandOf(ctx.site), topT = new Set(split(top).map(stem));
    // other searches that add at least one new word, in order of impressions
    const adds = qs.filter(q => q !== top && split(q).some(w => !STOP.has(w) && !topT.has(stem(w))));
    let title = cap(top);
    if (adds[0] && (title + ': ' + cap(adds[0])).length <= LIMITS.titleMax - (brand ? brand.length + 3 : 0)) title += ': ' + cap(adds[0]);
    if (brand && (title + ' | ' + brand).length <= LIMITS.titleMax) title += ' | ' + brand;
    title = cut(title, LIMITS.titleMax);
    let cover = adds.slice(0, 3), meta = '';
    const mk = list => `A clear guide to ${top}${list.length ? `, covering ${listText(list)}` : ''}.`;
    meta = mk(cover);
    while (meta.length > LIMITS.metaMax && cover.length) { cover = cover.slice(0, -1); meta = mk(cover); }
    for (let k = cover.length; meta.length < LIMITS.metaMin && k < Math.min(adds.length, 5); k++) { const m2 = mk(adds.slice(0, k + 1)); if (m2.length > LIMITS.metaMax) break; cover = adds.slice(0, k + 1); meta = m2; }
    if (meta.length < LIMITS.metaMin) { const more = [' Read the answers in one place, then see what to do next.', ' All the answers in one place.'].find(x => (meta + x).length <= LIMITS.metaMax); if (more) meta += more; }
    meta = cut(meta, LIMITS.metaMax);
    const fq = qs.find(isQuestion);
    const question = first(fq ? fq.replace(/\?*$/, '?') : `What should you know about ${top}?`);
    const covered = [...new Set(adds.slice(0, 4).flatMap(q => split(q).filter(w => !STOP.has(w) && !topT.has(stem(w)))))].slice(0, 5);
    const answer = `[Open with a one-sentence direct answer to “${question}”.] [Add two or three sentences with facts from your page${covered.length ? `, using the words ${covered.join(', ')}` : ''}.] [Keep it 40 to 60 words.]`;
    return { title, meta, faq: { q: question, a: answer }, source: 'template' };
  }

  // ── AI drafts ──
  // ctx: { url, path, action, query, queries, page (from textFromHtml or null), missing (words), site }
  function prompt(ctx) {
    const qs = (ctx.queries || []).slice(0, 12).map(r => `- "${r.q}" (${Math.round(r.impr || 0)} impressions${r.pos ? `, position ${(+r.pos).toFixed(1)}` : ''})`).join('\n');
    const pg = ctx.page && (ctx.page.title || ctx.page.text) ? `CURRENT TITLE: ${ctx.page.title || '(none)'}\nCURRENT META DESCRIPTION: ${ctx.page.meta || '(none)'}\nHEADINGS: ${(ctx.page.headings || []).slice(0, 15).map(h => h.text || h).join(' | ') || '(none)'}\nPAGE TEXT (excerpt):\n${String(ctx.page.text || '').slice(0, 3500)}` : 'PAGE TEXT: not available. You only know the page address and its searches.';
    return `You are an SEO copywriter. Write a new title tag, meta description and one FAQ answer for this page so it earns more clicks from the searches below.
PAGE: ${ctx.url || ctx.path || ''}
${ctx.action ? `WHAT TO FIX: ${ctx.action}\n` : ''}${ctx.query ? `MAIN SEARCH: "${ctx.query}"\n` : ''}SEARCHES THIS PAGE APPEARS FOR (Google Search Console):
${qs || '- (none)'}
${ctx.missing && ctx.missing.length ? `WORDS THESE SEARCHES USE THAT THE PAGE DOES NOT: ${ctx.missing.slice(0, 10).join(', ')}\n` : ''}${pg}

Rules:
- Title: 50 to 60 characters, main search near the start, matches what the page offers.
- Meta description: 140 to 160 characters, uses the searches' own words, says what the reader gets.
- FAQ: the question is the most important question-style search (or a natural question built from the main search); the answer is 40 to 60 words and starts with the direct answer.
- Use only facts found in PAGE TEXT. Do not invent numbers, prices, dates, years, names or claims. Where a fact is needed and not given, write it in [square brackets] for the owner to fill in.
- Plain language, no em dashes, no clickbait, no ALL CAPS.
Reply with JSON only, exactly: {"title":"...","meta":"...","faq_question":"...","faq_answer":"..."}`;
  }
  function parseAI(text) {
    const s = String(text || ''), i = s.indexOf('{'), j = s.lastIndexOf('}');
    if (i < 0 || j <= i) return null;
    let o; try { o = JSON.parse(s.slice(i, j + 1)); } catch (e) { return null; }
    const str = v => typeof v === 'string' ? v.replace(/\s*—\s*/g, ', ').replace(/\s+/g, ' ').trim() : '';
    const d = { title: str(o.title), meta: str(o.meta || o.meta_description || o.description), faq: { q: str(o.faq_question || (o.faq && o.faq.question)), a: str(o.faq_answer || (o.faq && o.faq.answer)) } };
    return d.title && d.meta && d.faq.q && d.faq.a ? d : null;
  }

  // plain notes on a draft: lengths against common limits, brackets still to fill
  function check(d) {
    if (!d) return [];
    const n = [], tl = d.title.length, ml = d.meta.length, fw = wordCount(d.faq.a.replace(/\[[^\]]*\]/g, ''));
    if (tl > LIMITS.titleMax) n.push(`Title is ${tl} characters; Google often cuts titles after about ${LIMITS.titleMax}.`);
    else if (tl < LIMITS.titleMin) n.push(`Title is ${tl} characters; there is room for more of the searches' words.`);
    if (ml > LIMITS.metaMax) n.push(`Meta description is ${ml} characters; Google often cuts after about ${LIMITS.metaMax}.`);
    else if (ml < LIMITS.metaMin) n.push(`Meta description is ${ml} characters; aim for ${LIMITS.metaMin} to ${LIMITS.metaMax}.`);
    if (d.source !== 'template' && (fw < LIMITS.faqMin - 5 || fw > LIMITS.faqMax + 10)) n.push(`FAQ answer is ${fw} words; answer boxes favour ${LIMITS.faqMin} to ${LIMITS.faqMax}.`);
    if (/\[[^\]]+\]/.test(d.title + d.meta + d.faq.q + d.faq.a)) n.push('Fill in the [square brackets] with facts from your page before publishing.');
    return n;
  }
  // FAQ as FAQPage structured data, for owners who add it to the page
  function faqSchema(d) {
    return JSON.stringify({ '@context': 'https://schema.org', '@type': 'FAQPage', mainEntity: [{ '@type': 'Question', name: d.faq.q, acceptedAnswer: { '@type': 'Answer', text: d.faq.a } }] }, null, 2);
  }

  window.CW_DRAFT = { LIMITS, normUrl, terms, pageQueries, textFromHtml, addressWords, missing, brief, brandOf, isQuestion, templateDraft, prompt, parseAI, check, faqSchema, wordCount };
})();
