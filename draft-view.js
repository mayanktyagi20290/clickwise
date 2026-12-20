// Ready-to-paste fixes (#fix): a drafted title, meta description and FAQ answer for an action's page, and the
// missing-words brief for that page (logic in draft.js). Drafts start as a template from the page's own searches;
// "Write with AI" uses Chrome's built-in AI (Gemini Nano, on this device) or the user's own free Gemini API key,
// which is kept in this browser only and sent straight to Google. Nothing is stored about the drafts.
(function () {
  'use strict';
  if (!window.CW_VIEWS || !window.CW_DRAFT) return;
  const { V, esc, ui } = window.CW_VIEWS;
  const X = window.CW_DRAFT, CW = window.CW, fmtN = CW.fmtN;
  const G = () => window.CW_GROWTH;
  const params = () => { const h = location.hash, i = h.indexOf('?'); return new URLSearchParams(i >= 0 ? h.slice(i + 1) : ''); };
  const KEY = 'cw:gemini-key', PREF = 'cw:ai-pref';
  const ls = { get: k => { try { return localStorage.getItem(k) || ''; } catch (e) { return ''; } }, set: (k, v) => { try { v ? localStorage.setItem(k, v) : localStorage.removeItem(k); return true; } catch (e) { return false; } } };
  const MODELS = ['gemini-flash-latest', 'gemini-2.5-flash'];
  const AIO_FIX = 'Rework for AI answers: an answer-first summary of 40–60 words, an FAQ for the questions, headings that match how people ask.';
  const p1 = v => v == null || !isFinite(v) ? '—' : (+v).toFixed(1);
  const link = t => '#fix?' + (t.id ? 'id=' + encodeURIComponent(t.id) : 'page=' + encodeURIComponent(t.url) + (t.query ? '&q=' + encodeURIComponent(t.query) : '') + (t.group === 'aio' ? '&from=aio' : ''));

  // Actions that have a page: Today's 5, AI Overview impact pages, then other open priorities.
  function targets(A, D) {
    const out = [], seen = new Set(), T = window.CW_TODAY, DV = window.CW_DECIDEVIEW;
    const add = t => { if (!t.url) return; const k = X.normUrl(t.url); if (seen.has(k)) return; seen.add(k); out.push(t); };
    const P = G() ? G().prio(A, D) : null;
    if (T && P) T.pick(P, T.N, DV ? DV.isMoneyFor(D.site) : null).forEach(r => add({ group: 'today', id: r.id, url: r.page && r.page.url, path: r.page && r.page.path, query: r.query, action: r.fix, label: r.label, lo: r.lo, hi: r.hi }));
    const R = window.CW_AIO ? window.CW_AIO.detect(A, D) : null;
    if (R && R.ready) R.pages.slice(0, 10).forEach(g => g.page && add({ group: 'aio', url: g.page.url, path: g.page.path, query: g.q[0], action: AIO_FIX, label: 'AI Overview impact', lost: g.lost }));
    if (P) P.items.filter(g => g.page && g.page.url && (!g.task || ['planned', 'progress'].includes(g.task.status))).slice(0, 40)
      .forEach(g => add({ group: 'other', id: g.id, url: g.page.url, path: g.page.path, query: T ? T.queryOf(g) : null, action: g.action, label: g.typeLabel, lo: g.impact && g.impact.lo, hi: g.impact && g.impact.hi }));
    return out;
  }
  function resolve(A, D) {
    const pr = params(), id = pr.get('id');
    if (id) {
      const P = G() ? G().prio(A, D) : null, g = P && P.items.find(x => x.id === id);
      if (!g || !g.page) return null;
      return { id, url: g.page.url, path: g.page.path, query: window.CW_TODAY ? window.CW_TODAY.queryOf(g) : null, action: g.action, label: g.typeLabel, lo: g.impact && g.impact.lo, hi: g.impact && g.impact.hi };
    }
    const url = pr.get('page');
    if (!url || !/^https?:\/\//i.test(url)) return null;
    const aio = pr.get('from') === 'aio';
    return { url, path: CW.pathOf ? CW.pathOf(url) : url, query: pr.get('q') || null, action: aio ? AIO_FIX : '', label: aio ? 'AI Overview impact' : '', group: aio ? 'aio' : '' };
  }

  // ── AI settings (shared by the list and the detail page) ──
  const settings = () => `<details class="panel fx-set" id="fx-set"><summary><b>Free AI for drafts</b> <span class="flat">· Chrome built-in AI or your own Gemini key</span></summary><div class="panel-b">
      <p>Clickwise has no server and pays for no AI. Drafts are written by <b>Chrome's built-in AI</b> (Gemini Nano, runs on this computer, desktop Chrome only) or by <b>Google's Gemini API with your own free key</b> (works on any device, within Google's free daily limits). Without either, you still get a template built from your searches.</p>
      <label class="fx-row">Use <select id="fx-pref"><option value="auto">Automatic: Chrome built-in AI first, then my key</option><option value="nano">Chrome built-in AI only</option><option value="gemini">My Gemini key only</option></select></label>
      <label class="fx-row">Gemini API key <input id="fx-key" type="password" autocomplete="off" spellcheck="false" placeholder="Paste a key from Google AI Studio"> <button type="button" class="btn-quiet" id="fx-key-save">Save</button> <button type="button" class="btn-quiet" id="fx-key-del">Forget key</button></label>
      <p class="td-note" id="fx-key-st"></p>
      <p class="td-note">Get a free key at aistudio.google.com › Get API key. The key is saved in this browser only and goes straight from your browser to Google, never to Clickwise or this site's code. When you use it, the page's searches and the page text are sent to Google to write the draft.</p></div></details>`;
  function mountSettings() {
    const k = document.getElementById('fx-key'), st = document.getElementById('fx-key-st'), pf = document.getElementById('fx-pref');
    if (!k) return;
    const show = () => { const v = ls.get(KEY); st.textContent = v ? `A key ending in …${v.slice(-4)} is saved in this browser.` : 'No key saved.'; };
    show();
    pf.value = ls.get(PREF) || 'auto'; pf.onchange = () => ls.set(PREF, pf.value === 'auto' ? '' : pf.value);
    document.getElementById('fx-key-save').onclick = () => { const v = k.value.trim(); if (!v) { st.textContent = 'Paste a key first.'; return; } if (!/^[\w-]{20,}$/.test(v)) { st.textContent = 'That does not look like a Gemini API key.'; return; } st.textContent = ls.set(KEY, v) ? '' : 'This browser blocked saving.'; k.value = ''; show(); };
    document.getElementById('fx-key-del').onclick = () => { ls.set(KEY, ''); k.value = ''; show(); };
  }

  // ── list of actions to draft ──
  function listPage(A, D) {
    const T = targets(A, D);
    const group = (g, title, sub) => {
      const rows = T.filter(t => t.group === g);
      if (!rows.length) return '';
      return `<section class="panel"><div class="panel-h"><h2>${title}</h2><p>${sub}</p></div><div class="tw"><table class="sp-t"><thead><tr><th scope="col">Page and search</th><th scope="col">Action</th><th class="r" scope="col">Clicks/month</th><th scope="col"></th></tr></thead><tbody>${rows.slice(0, 15).map(t => `<tr>
        <td><b>${esc(t.path || t.url)}</b>${t.query ? `<small class="flat"> “${esc(t.query)}”</small>` : ''}</td>
        <td>${t.label ? `<b>${esc(t.label)}:</b> ` : ''}${esc(t.action || '')}</td>
        <td class="r num">${t.lost != null ? fmtN(t.lost) + ' lost' : t.hi ? ui.range(t.lo || 0, t.hi) : '—'}</td>
        <td class="r"><a class="btn-quiet" href="${link(t)}">Draft fix</a></td></tr>`).join('')}</tbody></table></div></section>`;
    };
    const body = group('today', "Today's 5 actions", 'The dashboard\'s actions that point at one page.') + group('aio', 'AI Overview impact', 'Pages whose searches likely lost clicks to AI answers.') + group('other', 'Other priorities', 'Open priorities that point at one page, in score order.');
    return { html: ui.head('Ready-to-paste fixes', 'For each action: a new title, meta description and FAQ answer built from the page\'s real searches, and the words those searches use that the page never does.') + settings() + (body || `<section class="panel"><p class="empty">No open action points at a single page in this analysis.</p></section>`), mount: mountSettings };
  }

  // ── one action ──
  const draftBox = d => {
    const row = (id, label, text, max, extra) => `<div class="fx-f"><div class="fx-fh"><b>${label}</b>${max ? ` <span class="fx-n ${text.length > max ? 'over' : ''}">${text.length} / ${max}</span>` : ''}${extra || ''}<button type="button" class="btn-quiet fx-cp" data-copy="${id}">Copy</button></div><p class="fx-t" id="${id}">${esc(text)}</p></div>`;
    const words = X.wordCount(d.faq.a);
    return `${row('fx-title', 'Title', d.title, X.LIMITS.titleMax)}${row('fx-meta', 'Meta description', d.meta, X.LIMITS.metaMax)}
      ${row('fx-fq', 'FAQ question', d.faq.q, 0)}${row('fx-fa', d.source === 'template' ? 'FAQ answer outline' : 'FAQ answer', d.faq.a, 0, d.source === 'template' ? '' : ` <span class="fx-n">${words} words</span>`)}
      <details class="fx-sch"><summary>FAQ as structured data (FAQPage JSON-LD)</summary><div class="fx-fh"><button type="button" class="btn-quiet fx-cp" data-copy="fx-schema">Copy</button></div><pre class="fx-t" id="fx-schema">${esc(X.faqSchema(d))}</pre></details>
      ${X.check(d).map(n => `<p class="td-note">${esc(n)}</p>`).join('')}`;
  };
  const badge = d => d.source === 'template' ? '<span class="tag">Template from your searches</span>' : `<span class="tag ai">AI-written · ${esc(d.engine)}</span>`;
  const briefHtml = (m, src) => {
    const lines = X.brief(m);
    const rows = m.queries.filter(r => r.missing.length).slice(0, 12);
    return `<p class="flat">${esc(src)}</p><div class="fx-f"><div class="fx-fh"><b>Brief</b><button type="button" class="btn-quiet fx-cp" data-copy="fx-brief">Copy</button></div><div class="fx-t" id="fx-brief">${lines.map(l => `<p>${esc(l)}</p>`).join('')}</div></div>
      ${rows.length ? `<div class="tw"><table class="sp-t"><thead><tr><th scope="col">Search</th><th class="r" scope="col">Impressions</th><th scope="col">Words the page never uses</th></tr></thead><tbody>${rows.map(r => `<tr><td>${esc(r.q)}${r.none ? ' <span class="tag watch">Not mentioned</span>' : ''}</td><td class="r num">${fmtN(r.impr)}</td><td>${esc(r.missing.join(', '))}</td></tr>`).join('')}</tbody></table></div>` : ''}`;
  };

  function detail(A, D, t) {
    const isBrand = A.isBrand || (() => false);
    const hasQP = !!(D.QP && D.QP.length);
    let queries = X.pageQueries(D, t.url, { isBrand, n: 12 });
    if (!queries.length && t.query) {
      const r = (A.Q || D.Q || []).find(x => x.q === t.query);
      queries = [{ q: t.query, clicks: r ? r.clicks : 0, impr: r ? r.impr : 0, pos: r ? r.pos : null }];
    }
    const site = typeof D.site === 'string' ? D.site : '';
    const tmpl = X.templateDraft({ queries, site, query: t.query });
    const head = `<nav class="crumbs" aria-label="Breadcrumb"><a href="#fix">Ready-to-paste fixes</a><span class="sep">/</span><span>${esc(t.path || t.url)}</span></nav>` +
      ui.head('Ready-to-paste fix', `<a href="${esc(t.url)}" target="_blank" rel="noopener">${esc(t.path || t.url)}</a>${t.query ? ` · “${esc(t.query)}”` : ''}`);
    const act = t.action ? `<section class="panel"><div class="panel-b"><p>${t.label ? `<b>${esc(t.label)}:</b> ` : ''}${esc(t.action)}${t.hi ? ` <span class="tag gain">${esc(ui.range(t.lo || 0, t.hi))} clicks/month</span>` : ''}${t.id ? ` <a href="#opp?id=${encodeURIComponent(t.id)}">Full detail</a>` : ''}</p></div></section>` : '';
    const qNote = hasQP ? '' : '<p class="td-note">An export has no search-to-page data, so the drafts use this action\'s search only. Connect Search Console for every search the page gets.</p>';
    const html = head + act + `<section class="panel" id="fx-draft"><div class="panel-h"><h2>Drafts to paste</h2><p>Built from ${queries.length} real search${queries.length === 1 ? '' : 'es'} for this page. Check every draft against the page before publishing.</p></div>
      <div class="panel-b"><div class="fx-bar"><span id="fx-badge">${tmpl ? badge(tmpl) : ''}</span> <button type="button" class="btn-primary sm" id="fx-ai">Write with AI</button> <button type="button" class="btn-quiet" id="fx-tm" hidden>Back to template</button> <span class="meta" id="fx-msg"></span></div>
      <div id="fx-box">${tmpl ? draftBox(tmpl) : '<p class="empty">No search for this page in the loaded data, so there is nothing to draft from.</p>'}</div>${qNote}</div></section>
      <section class="panel" id="fx-miss"><div class="panel-h"><h2>Missing words on this page</h2><p>Words the page's searches use that the page itself never does. Adding them where they read naturally helps Google and AI answers match the page to those searches.</p></div>
      <div class="panel-b"><div id="fx-mb"><p class="flat">Reading the page…</p></div>
      <details class="fx-paste"><summary>Check against pasted page text</summary><textarea id="fx-paste-in" rows="5" placeholder="Paste the page's HTML (View source) or its visible text"></textarea> <button type="button" class="btn-quiet" id="fx-paste-go">Check pasted text</button></details></div></section>
      <section class="panel"><div class="panel-h"><h2>Searches used</h2><p>Non-brand searches this page appeared for, most impressions first.</p></div>
      ${queries.length ? `<div class="tw"><table class="sp-t"><thead><tr><th scope="col">Search</th><th class="r" scope="col">Clicks</th><th class="r" scope="col">Impressions</th><th class="r" scope="col">Avg pos</th></tr></thead><tbody>${queries.map(r => `<tr><td>${esc(r.q)}</td><td class="r num">${fmtN(r.clicks)}</td><td class="r num">${fmtN(r.impr)}</td><td class="r num">${p1(r.pos)}</td></tr>`).join('')}</tbody></table></div>` : '<p class="empty">None in the loaded data.</p>'}</section>` + settings();

    const mount = () => {
      mountSettings();
      const st = { page: null, src: '', tmpl, cur: tmpl };
      const isBrandWord = w => isBrand(w);
      const mb = document.getElementById('fx-mb'), msg = document.getElementById('fx-msg'), box = document.getElementById('fx-box');
      const showMiss = () => { if (mb.isConnected) mb.innerHTML = briefHtml(X.missing(queries, st.page, { isBrandWord }), st.src); };
      const useAddress = why => { st.page = { title: '', meta: '', headings: [], text: X.addressWords(t.url) }; st.mode = 'address'; st.src = why; showMiss(); };
      const usePage = (pg, src) => { st.page = pg; st.mode = 'page'; st.src = src; showMiss(); };
      // read the live page; most sites do not allow other websites to read them (CORS), so fall back to the address
      const ctl = typeof AbortController !== 'undefined' ? new AbortController() : null, timer = setTimeout(() => ctl && ctl.abort(), 8000);
      fetch(t.url, { mode: 'cors', credentials: 'omit', signal: ctl ? ctl.signal : undefined })
        .then(r => { if (!r.ok) throw new Error('HTTP ' + r.status); if (!/html|text/i.test(r.headers.get('content-type') || 'text/html')) throw new Error('not a web page'); return r.text(); })
        .then(h => { const pg = X.textFromHtml(h); if (!(pg.title || pg.text)) throw new Error('empty'); usePage(pg, `Compared with the live page: its title, meta description, headings and text.`); })
        .catch(() => useAddress('This site does not let other websites read its pages (a browser rule called CORS), so this compares the searches with the page address only. Paste the page\'s HTML or text below for a full check.'))
        .then(() => clearTimeout(timer));
      document.getElementById('fx-paste-go').onclick = () => {
        const v = document.getElementById('fx-paste-in').value;
        if (!v.trim()) return;
        const pg = /<[a-z!][\s\S]*>/i.test(v) ? X.textFromHtml(v) : { title: '', meta: '', headings: [], text: v };
        usePage(pg, 'Compared with the page text you pasted.');
      };
      const tmBtn = document.getElementById('fx-tm');
      const draw = d => { st.cur = d; box.innerHTML = draftBox(d); document.getElementById('fx-badge').innerHTML = badge(d); tmBtn.hidden = d.source === 'template'; };
      tmBtn.onclick = () => { if (st.tmpl) draw(st.tmpl); msg.textContent = ''; };
      const aiBtn = document.getElementById('fx-ai');
      if (!tmpl) aiBtn.disabled = true;
      aiBtn.onclick = async () => {
        aiBtn.disabled = true;
        try {
          const m = X.missing(queries, st.page, { isBrandWord });
          const pr = X.prompt({ url: t.url, path: t.path, action: t.action, query: t.query, queries, page: st.mode === 'page' ? st.page : null, missing: m.words.map(x => x.w), site });
          const r = await write(pr, s => { msg.textContent = s; });
          if (!r) return;
          const d = X.parseAI(r.text);
          if (!d) { msg.textContent = 'The AI reply could not be read, so the template stays. Try again.'; return; }
          d.source = 'ai'; d.engine = r.engine; draw(d);
          msg.textContent = st.mode === 'page' ? '' : 'Written without the page text: check facts and fill any [brackets].';
        } finally { aiBtn.disabled = false; }
      };
    };
    return { html, mount };
  }

  // ── AI providers ──
  const nanoApi = () => window.LanguageModel || (window.ai && window.ai.languageModel) || null;
  async function nanoReady() {
    const LM = nanoApi(); if (!LM || !LM.create) return 'missing';
    try { const a = LM.availability ? await LM.availability() : 'available'; return a === 'unavailable' ? 'unavailable' : a; } catch (e) { return 'missing'; }
  }
  async function viaNano(prompt, say) {
    const LM = nanoApi(), a = await nanoReady();
    say(a === 'available' ? 'Writing with Chrome built-in AI…' : 'Downloading Chrome\'s on-device model (first time only)…');
    const ses = await LM.create({ expectedOutputs: [{ type: 'text', languages: ['en'] }], monitor(m) { m.addEventListener('downloadprogress', e => say('Downloading model ' + Math.round(e.loaded * 100) + '%')); } });
    try { return String(await ses.prompt(prompt)); } finally { try { ses.destroy(); } catch (e) { } }
  }
  async function viaGemini(prompt, key, say) {
    say('Writing with Gemini…');
    let last = '';
    for (const m of MODELS) {
      const r = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${m}:generateContent`, {
        method: 'POST', headers: { 'Content-Type': 'application/json', 'x-goog-api-key': key },
        body: JSON.stringify({ contents: [{ role: 'user', parts: [{ text: prompt }] }], generationConfig: { temperature: 0.4, responseMimeType: 'application/json' } })
      });
      if (r.status === 404) { last = 'model not found'; continue; }
      if (r.status === 400 || r.status === 401 || r.status === 403) throw new Error('Google did not accept this API key. Check it in Free AI for drafts below.');
      if (r.status === 429) throw new Error('The free Gemini limit for now is used up. Try again later, or use Chrome\'s built-in AI.');
      if (!r.ok) throw new Error('Gemini returned an error (' + r.status + ').');
      const j = await r.json(), c = j && j.candidates && j.candidates[0];
      const txt = c && c.content && (c.content.parts || []).map(p => p.text || '').join('');
      if (!txt) throw new Error('Gemini returned no text.');
      return txt;
    }
    throw new Error('Gemini: ' + last);
  }
  // returns { text, engine } or null after saying why
  async function write(prompt, say) {
    const pref = ls.get(PREF) || 'auto', key = ls.get(KEY);
    const nano = pref !== 'gemini' ? await nanoReady() : 'missing';
    try {
      if (pref !== 'gemini' && nano !== 'missing' && nano !== 'unavailable') return { text: await viaNano(prompt, say), engine: 'Chrome built-in AI on this device' };
      if (pref !== 'nano' && key) return { text: await viaGemini(prompt, key, say), engine: 'Gemini with your key' };
    } catch (e) {
      // Chrome's model can fail on some machines: try the key before giving up
      if (pref === 'auto' && key && nano !== 'missing' && !/Gemini|API key|limit/.test(String(e && e.message))) {
        try { return { text: await viaGemini(prompt, key, say), engine: 'Gemini with your key' }; } catch (e2) { say(e2.message || String(e2)); return null; }
      }
      say((e && e.message) || String(e)); return null;
    }
    const set = document.getElementById('fx-set'); if (set) set.open = true;
    say(pref === 'nano' ? 'Chrome built-in AI is not available here. It needs desktop Chrome with on-device AI turned on.' : 'No free AI here yet: use desktop Chrome with built-in AI, or add a free Gemini key below.');
    return null;
  }

  V.fix = (A, D) => {
    const pr = params();
    if (!pr.get('id') && !pr.get('page')) return listPage(A, D);
    const t = resolve(A, D);
    if (!t) return { html: ui.head('Ready-to-paste fix', '') + `<section class="panel"><p class="empty">This action is not in the current analysis (the data or settings may have changed). <a href="#fix">All actions</a></p></section>` };
    return detail(A, D, t);
  };
  window.CW_DRAFTVIEW = { targets, link };
})();
