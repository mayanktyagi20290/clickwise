// Blog insights (#blog-insights): what works on the blog, what to write next, questions to answer for AI answers,
// internal links to add and a status for every post (logic in blog.js). Search Console data only. The only thing
// stored is the owner's choice of blog folders, per site, in this browser (cw:blog:<site>).
(function () {
  'use strict';
  if (!window.CW_VIEWS || !window.CW_BLOG) return;
  const { V, esc, ui } = window.CW_VIEWS;
  const CW = window.CW, X = window.CW_BLOG, fmtN = CW.fmtN;
  const key = site => 'cw:blog:' + (site || 'site');
  function saved(site) { try { const v = JSON.parse(localStorage.getItem(key(site))); return Array.isArray(v) ? v.map(X.normFolder).filter(Boolean).slice(0, 20) : []; } catch (e) { return []; } }
  function save(site, list) { try { if (list.length) localStorage.setItem(key(site), JSON.stringify([...new Set(list)].slice(0, 20))); else localStorage.removeItem(key(site)); return true; } catch (e) { return false; } }
  const p1 = v => v == null || !isFinite(v) ? '—' : (+v).toFixed(1);
  const pct = v => v == null || !isFinite(v) ? '—' : (+v).toFixed(1) + '%';
  const chg = v => v == null ? '<span class="flat">—</span>' : `<span class="${v >= 0 ? 'up' : 'down'}">${v >= 0 ? '▲' : '▼'} ${Math.abs(v).toFixed(0)}%</span>`;
  const draft = (url, q) => /^https?:\/\//i.test(url || '') ? ` <a class="btn-quiet" href="#fix?page=${encodeURIComponent(url)}${q ? '&q=' + encodeURIComponent(q) : ''}" title="Drafted title, meta and FAQ answer from this page's searches">Draft fix</a>` : '';
  const VERD = { win: ['gain', 'Works: write more'], promising: ['gain', 'Promising'], rising: ['gain', 'Rising'], demand: ['watch', 'Demand, weak rank'], ctr: ['watch', 'Low CTR'], weak: ['risk', 'Weak'], steady: ['', 'Steady'] };
  const STATUS = { star: ['gain', 'Star'], rising: ['gain', 'Rising'], near: ['watch', 'Almost there'], ctr: ['watch', 'Low CTR'], fading: ['risk', 'Fading'], dead: ['risk', 'Seen, not clicked'], quiet: ['', 'Hardly shown'], steady: ['', 'Steady'] };
  const GAP = { new: ['gain', 'New post'], nopost: ['gain', 'New post'], expand: ['watch', 'Expand post'] };
  const QT = { answer: ['gain', 'Answer it (top 5)'], push: ['watch', 'Push it'], write: ['', 'Cover it'] };
  const tag = (m, k) => { const t = m[k] || ['', k]; return `<span class="tag ${t[0]}">${esc(t[1])}</span>`; };
  const TONE = { win: 'gain', opp: 'watch', risk: 'risk', info: '' };
  const TONE_L = { win: 'Works', opp: 'Opportunity', risk: 'Watch out', info: 'Good to know' };

  V['blog-insights'] = (A, D) => {
    const mine = saved(D.site);
    const R = X.analyse(A, D, { folders: mine });
    const head = ui.head('Blog insights', 'What works on your blog and what to write next: the topics and kinds of post that earn clicks, searches with no strong post yet, questions to answer for AI answers, internal links to add, and a status for every post. Search Console data only.');
    const chooser = `<section class="panel bi-scope"><div class="bi-scope-row"><span class="flat">Blog folders${R.chosen ? ' (your choice)' : ' (found from your addresses)'}:</span> ${R.folders.length ? R.folders.map(f => `<span class="chip-ex">${esc(f)}</span>`).join(' ') : '<b>none found</b>'}
      <form class="bi-form" id="bi-form"><input id="bi-in" type="text" maxlength="300" placeholder="e.g. /blog/, /guides/" aria-label="Blog folders, separated by commas" value="${esc(mine.join(', '))}"><button type="submit" class="btn-quiet">Use these</button>${R.chosen ? '<button type="button" class="btn-link" id="bi-auto">Find them for me</button>' : ''}<span class="flat" id="bi-msg"></span></form></div>
      ${R.detected.length > 1 || (R.chosen && R.detected.length) ? `<p class="td-note">Folders that look like a blog: ${R.detected.map(o => `${esc(o.folder)} (${fmtN(o.pages)} pages)`).join(', ')}.</p>` : ''}</section>`;
    const mount0 = () => {
      const fm = document.getElementById('bi-form'), inp = document.getElementById('bi-in'), msg = document.getElementById('bi-msg');
      if (fm) fm.addEventListener('submit', e => { e.preventDefault(); const list = inp.value.split(/[,\s]+/).map(X.normFolder).filter(Boolean); if (!save(D.site, list)) { msg.textContent = 'Could not save in this browser.'; return; } window.dispatchEvent(new HashChangeEvent('hashchange')); });
      const au = document.getElementById('bi-auto'); if (au) au.addEventListener('click', () => { save(D.site, []); window.dispatchEvent(new HashChangeEvent('hashchange')); });
    };
    if (!R.posts.length) {
      const why = R.reason === 'no-folder' ? 'No folder that looks like a blog (blog, guides, articles, news…) was found in your addresses. Type the folder your posts live in above, like /resources/.' : 'No posts with impressions in these folders for this date range. Check the folder above.';
      return { html: head + chooser + `<section class="panel"><p class="empty">${why}</p></section>`, mount: mount0 };
    }
    const T = R.totals, m = R.perMonth;
    const strip = `<div class="strip">${ui.stat(fmtN(T.posts), 'posts with impressions')}${ui.stat(fmtN(T.monthly), 'blog clicks a month')}${ui.stat(T.share == null ? '—' : T.share.toFixed(0) + '%', 'of all site clicks')}${ui.stat(pct(T.ctr), 'blog CTR')}${ui.stat(p1(T.pos), 'average position', T.pos > 10 ? 'watch' : '')}${ui.stat(T.change == null ? '—' : (T.change >= 0 ? '+' : '') + T.change.toFixed(0) + '%', 'clicks vs previous period', T.change == null ? '' : T.change >= 0 ? 'gain' : 'risk')}</div>`;

    const sum = `<section class="panel bi-sum" id="bi-summary"><div class="panel-h"><h2>What your blog data says</h2><span class="dc-acts"><button type="button" class="btn-link" id="bi-copy">Copy</button></span></div>
      ${R.summary.length ? `<ul class="bi-list">${R.summary.map(s => `<li><span class="tag ${TONE[s.tone]}">${TONE_L[s.tone]}</span> <a href="${esc(s.link)}">${esc(s.text)}</a></li>`).join('')}</ul>` : '<p class="empty">Not enough data for clear conclusions yet.</p>'}
      <p class="td-note">Built by fixed rules from your Search Console data, not AI-written. Clicks a month are estimates from your own click rates.</p></section>`;

    // topics
    R.topics.forEach(t => { t.changeN = t.change == null ? -1e9 : t.change; t.postsTxt = t.posts.map(p => p.path).join(' '); });
    const tcols = [
      { k: 'label', l: 'Topic', f: t => `<b>${esc(t.label)}</b><br><small class="flat">${t.top.slice(0, 3).map(esc).join(' · ')}</small>`, csv: t => t.label },
      { k: 'verdict', l: 'Verdict', f: t => `${tag(VERD, t.verdict)}<br><small>${esc(t.why)}</small>`, csv: t => VERD[t.verdict][1] },
      { k: 'n', l: 'Posts', r: 1, f: t => `<span title="${esc(t.postsTxt)}">${t.n}</span>` },
      { k: 'perPost', l: 'Clicks per post', r: 1, f: t => fmtN(Math.round(t.perPost)) , csv: t => Math.round(t.perPost) },
      ui.C.clicks, ui.C.impr, ui.C.ctr, ui.C.pos,
      { k: 'changeN', l: 'vs before', r: 1, f: t => chg(t.change), csv: t => t.change == null ? '' : Math.round(t.change) },
      { k: 'gain', l: 'Clicks/month to gain', r: 1, f: t => fmtN(Math.round(t.gain)) },
      { k: 'act', l: 'Do this', sort: false, f: t => esc(t.act) }
    ];
    const topics = `<section class="panel" id="bi-topics"><div class="panel-h"><h2>Topics that work for you (${R.topics.length})</h2><p>Posts grouped by the phrase their searches share. “Works: write more” topics earn well above your blog average per post, so similar posts have the best odds. “Demand, weak rank” topics are shown a lot but rank low: one stronger post can unlock them.</p></div>
      ${ui.table('t-bi-topics', tcols, R.topics, { sort: 'clicks', file: 'blog-topics', pageSize: 15, searchKeys: ['label', 'postsTxt'], filters: [{ key: 'verdict', label: 'Verdict', options: Object.keys(VERD).filter(k => R.topics.some(t => t.verdict === k)).map(k => [k, VERD[k][1]]), test: (r, v) => r.verdict === v }] })}</section>`;

    // formats
    const maxPP = Math.max(1, ...R.formats.map(f => f.perPost));
    const fcols = [
      { k: 'name', l: 'Kind of post', f: f => `<b>${esc(f.name)}</b><br><small class="flat">${f.examples.map(esc).join(' · ')}</small>`, csv: f => f.name },
      { k: 'verdict', l: 'Verdict', f: f => tag(VERD, f.verdict), csv: f => VERD[f.verdict][1] },
      { k: 'n', l: 'Posts', r: 1 },
      { k: 'perPost', l: 'Clicks per post', f: f => `<span class="bi-bar" aria-hidden="true"><i style="width:${Math.max(2, f.perPost / maxPP * 100).toFixed(0)}%"></i></span> <b>${fmtN(Math.round(f.perPost))}</b> <small class="flat">${f.ratio.toFixed(1)}× avg</small>`, csv: f => Math.round(f.perPost) },
      { k: 'share', l: 'Share of blog clicks', r: 1, f: f => f.share.toFixed(0) + '%', csv: f => f.share.toFixed(1) },
      ui.C.ctr, ui.C.pos
    ];
    const formats = `<section class="panel" id="bi-formats"><div class="panel-h"><h2>Kinds of post that work</h2><p>Each post is sorted by its address and the searches it gets: how-to, lists, comparisons, “what is”, tips and so on. Clicks per post shows which kind earns most for the effort of one post. Your blog average is ${fmtN(Math.round(T.perPost))} clicks per post.</p></div>
      ${ui.table('t-bi-formats', fcols, R.formats, { sort: 'perPost', file: 'blog-post-kinds', search: false, pageSize: 15 })}</section>`;

    // write next
    R.gaps.forEach(g => { g.imprM = Math.round(g.impr * m); g.alsoTxt = g.also.join(' '); });
    const gcols = [
      { k: 'title', l: 'Post idea', f: g => `<b>${esc(g.title)}</b><br><small class="flat">for “${esc(g.q)}”${g.also.length ? ' and ' + g.also.slice(0, 3).map(x => '“' + esc(x) + '”').join(', ') : ''}</small>`, csv: g => g.title + ' | ' + [g.q].concat(g.also).join('; ') },
      { k: 'kind', l: 'Type', f: g => tag(GAP, g.kind), csv: g => GAP[g.kind][1] },
      { k: 'format', l: 'Kind of post', f: g => esc(g.format) },
      { k: 'imprM', l: 'Impressions a month', r: 1, f: g => fmtN(g.imprM) },
      { k: 'pos', l: 'You rank now', r: 1, f: g => `${p1(g.pos)}<br><small class="flat">${ui.urlCell(g.p, g.path)}</small>`, csv: g => p1(g.pos) + ' ' + g.p },
      { k: 'gain', l: 'Clicks/month at position 5', r: 1, f: g => fmtN(g.gain) },
      { k: 'what', l: 'Do this', sort: false, f: g => esc(g.what) + (g.kind === 'expand' ? draft(g.p, g.q) : '') }
    ];
    const write = `<section class="panel" id="bi-write"><div class="panel-h"><h2>Write next (${R.gaps.length})</h2><p>Searches you already show for where no post of yours ranks well: a post that only touches the topic, or a question landing on a non-blog page. One idea per topic, with a working title (no year, so it stays evergreen). Sorted by clicks a month it could add at position 5.</p></div>
      ${ui.table('t-bi-write', gcols, R.gaps, { sort: 'gain', file: 'blog-write-next', pageSize: 15, searchKeys: ['title', 'q', 'alsoTxt', 'path'], filters: [{ key: 'kind', label: 'Type', options: [['new', 'New post'], ['expand', 'Expand post']], test: (r, v) => v === 'new' ? r.kind !== 'expand' : r.kind === v }], empty: 'No clear gaps: your posts already rank for the searches they show for.' })}</section>`;

    // questions
    const qcols = [ui.C.q, { k: 'path', l: 'Post', cls: 'u', f: r => ui.urlCell(r.p, r.path), csv: r => r.p }, ui.C.impr, ui.C.clicks, ui.C.pos,
      { k: 'tier', l: 'Status', f: r => tag(QT, r.tier), csv: r => QT[r.tier][1] },
      { k: 'act', l: 'Do this', sort: false, f: r => esc(r.act) + draft(r.p, r.q) }];
    const qa = R.questions.filter(r => r.tier === 'answer').length;
    const questions = `<section class="panel" id="bi-questions"><div class="panel-h"><h2>Questions people ask (${R.questions.length})</h2><p>Question searches that reach your posts. AI answers and featured snippets quote short, direct answers from pages that already rank, so ${qa ? `start with the ${qa} in the top 5` : 'push these into the top 5 first'}: the question as a heading, a 40–60 word answer under it, and FAQPage schema. Draft fix writes the answer for you. Also see <a href="#aio">AI Overview impact</a>.</p></div>
      ${ui.table('t-bi-q', qcols, R.questions, { sort: 'impr', file: 'blog-questions', pageSize: 15, searchKeys: ['q', 'path'], filters: [{ key: 'tier', label: 'Status', options: Object.keys(QT).map(k => [k, QT[k][1]]), test: (r, v) => r.tier === v }], empty: 'No question searches reach your posts yet.' })}</section>`;

    // internal links
    const lcols = [
      { k: 'fromPath', l: 'Add a link on', cls: 'u', f: r => ui.urlCell(r.from, r.fromPath), csv: r => r.from },
      { k: 'path', l: 'Pointing to', cls: 'u', f: r => ui.urlCell(r.to, r.path), csv: r => r.to },
      { k: 'anchor', l: 'Link text', f: r => `“${esc(r.anchor)}”`, csv: r => r.anchor },
      { k: 'pos', l: 'Target position', r: 1, f: r => p1(r.pos) },
      ui.C.impr,
      { k: 'gain', l: 'Clicks/month if it climbs 3 places', r: 1, f: r => fmtN(r.gain) }
    ];
    const links = `<section class="panel" id="bi-links"><div class="panel-h"><h2>Internal links to add (${R.links.length})</h2><p>From the post that leads each topic to its posts that are close to the top, with the search they should rank for as the link text. Search Console cannot see your existing links, so skip any that are already there.</p></div>
      ${ui.table('t-bi-links', lcols, R.links, { sort: 'gain', file: 'blog-internal-links', pageSize: 15, searchKeys: ['fromPath', 'path', 'anchor'], empty: 'No link suggestions: topics have one post each or their posts already rank in the top 3.' })}</section>`;

    // every post
    R.posts.forEach(r => { r.statusL = STATUS[r.status][1]; r.formatL = r.format.name; r.changeN = r.change == null ? -1e9 : r.change; });
    const pcols = [
      { k: 'path', l: 'Post', cls: 'u', f: r => `${ui.urlCell(r.p, r.path)}<br><small class="flat">${esc(r.topic)} · ${esc(r.formatL)}</small>`, csv: r => r.p },
      { k: 'statusL', l: 'Status', f: r => tag(STATUS, r.status), csv: r => r.statusL },
      { k: 'next', l: 'Next step', sort: false, f: r => esc(r.next) + (r.link ? ` <a class="btn-quiet" href="${esc(r.link)}">${r.link.startsWith('#fix') ? 'Draft fix' : 'Open'}</a>` : ''), csv: r => r.next },
      ui.C.clicks, ui.C.impr, ui.C.ctr, ui.C.pos,
      { k: 'changeN', l: 'Clicks vs before', r: 1, f: r => chg(r.change), csv: r => r.change == null ? '' : Math.round(r.change) },
      { k: 'nq', l: 'Searches', r: 1 },
      { k: 'gain', l: 'Clicks/month to gain', r: 1, f: r => fmtN(r.gain) }
    ];
    const counts = Object.keys(STATUS).map(k => [k, R.posts.filter(r => r.status === k).length]).filter(x => x[1]);
    const posts = `<section class="panel" id="bi-posts"><div class="panel-h"><h2>Every post (${R.posts.length})</h2><p>${counts.map(([k, n]) => `${n} ${esc(STATUS[k][1].toLowerCase())}`).join(' · ')}. The top ${T.topN} post${T.topN > 1 ? 's bring' : ' brings'} ${T.topShare.toFixed(0)}% of blog clicks.${T.archive ? ` ${T.archive} tag, category or archive page${T.archive > 1 ? 's are' : ' is'} left out.` : ''}</p></div>
      ${ui.table('t-bi-posts', pcols, R.posts, { sort: 'clicks', file: 'blog-posts', pageSize: 25, searchKeys: ['path', 'topic', 'formatL'], filters: [{ key: 'status', label: 'Status', options: counts.map(([k]) => [k, STATUS[k][1]]), test: (r, v) => r.status === v }, { key: 'format', label: 'Kind', options: R.formats.map(f => [f.id, f.name]), test: (r, v) => r.format.id === v }] })}</section>`;

    // search length
    const lencols = [{ k: 'name', l: 'Search length' }, { k: 'n', l: 'Searches', r: 1 }, ui.C.clicks, ui.C.impr, ui.C.ctr, ui.C.pos, { k: 'share', l: 'Share of blog clicks', r: 1, f: r => r.share.toFixed(0) + '%', csv: r => r.share.toFixed(1) }];
    const lengths = R.lengths.length ? `<section class="panel" id="bi-length"><div class="panel-h"><h2>Short or long searches</h2><p>Which search lengths bring your blog clicks. If long, specific searches click better, write narrow posts that answer one need each.</p></div>
      ${ui.table('t-bi-len', lencols, R.lengths, { sort: null, file: 'blog-search-length', search: false, pageSize: 10 })}</section>` : '';

    const also = `<p class="td-note bi-also">More for the blog: <a href="#content-decay">Content decay</a> (posts sliding slowly) · <a href="#cannibal">Cannibalisation</a> (posts competing for one search) · <a href="#years">Searches with a year</a> (posts to update for next year) · <a href="#seasonal">Seasonal planner</a> (when to refresh) · <a href="#blog?folder=${encodeURIComponent(R.folders[0])}">Folder action plan</a>.</p>`;
    const jump = `<nav class="bi-jump" aria-label="On this page"><a href="#blog-insights?s=topics">Topics</a><a href="#blog-insights?s=formats">Kinds of post</a><a href="#blog-insights?s=write">Write next</a><a href="#blog-insights?s=questions">Questions</a><a href="#blog-insights?s=links">Internal links</a><a href="#blog-insights?s=posts">Every post</a></nav>`;
    const html = head + chooser + strip + jump + sum + topics + formats + write + questions + links + posts + lengths + also;
    const ids = ['t-bi-topics', 't-bi-formats', 't-bi-write', 't-bi-q', 't-bi-links', 't-bi-posts', 't-bi-len'];
    return {
      html, mount: () => {
        mount0();
        ids.forEach(id => { if (document.getElementById(id) || ui.TABLES[id]) ui.drawTable(id); });
        const b = document.getElementById('bi-copy');
        if (b) b.addEventListener('click', () => {
          const t = X.summaryText(R, D.site);
          const manual = () => { b.textContent = 'Select and copy below'; const pre = document.createElement('textarea'); pre.className = 'bi-copybox'; pre.readOnly = true; pre.value = t; b.closest('section').appendChild(pre); pre.select(); };
          if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(t).then(() => { b.textContent = 'Copied'; setTimeout(() => { b.textContent = 'Copy'; }, 1500); }, manual); else manual();
        });
        const s = (location.hash.match(/[?&]s=([a-z]+)/) || [])[1];
        if (s) { const el = document.getElementById('bi-' + s); if (el) el.scrollIntoView({ block: 'start' }); }
      }
    };
  };
})();
