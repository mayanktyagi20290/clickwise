// Dashboard cards for Today's 5 actions and the 14-day impact check (logic in today.js).
// Done turns an action into a task (kept in this browser per site, like every task) dated today; Undo removes a
// task that Done created. Impact numbers are read live from the loaded data source and never stored.
(function () {
  'use strict';
  if (!window.CW_VIEWS || !window.CW_TODAY) return;
  const { esc, ui } = window.CW_VIEWS;
  const { pctf, range } = ui;
  const CW = window.CW, T = window.CW_TODAY, TK = window.CW_TASKS, FX = window.CW_FIXES, fmtN = CW.fmtN;
  const G = () => window.CW_GROWTH;
  const rerender = () => window.dispatchEvent(new HashChangeEvent('hashchange'));
  const fmtD = s => s ? new Date(s + 'T00:00:00').toLocaleDateString('en-GB', { day: 'numeric', month: 'short' }) : '';
  const SHOWN = 5;

  // ── Today's 5 actions ──
  function card(A, D) {
    const DV = window.CW_DECIDEVIEW, isMoney = DV ? DV.isMoneyFor(D.site) : null;
    const P = G() ? G().prio(A, D) : null, rows = T.pick(P, T.N, isMoney);
    const body = rows.length ? rows.map((r, i) => `<div class="td-row">
        <span class="td-n">${i + 1}</span>
        <div class="td-main">
          <div class="td-where">${r.money ? '<span class="tag gain" title="One of your money pages">Money page</span>' : ''}${r.page ? `<a href="${esc(r.page.url)}" target="_blank" rel="noopener" title="${esc(r.page.url)}">${esc(r.page.path)}</a>` : '<span class="flat">No single page</span>'}${r.query ? `<span class="td-qy" title="${esc(r.query)}">“${esc(r.query)}”</span>` : ''}</div>
          <div class="td-fix"><a href="#opp?id=${encodeURIComponent(r.id)}"><b>${esc(r.label)}:</b></a> ${esc(r.fix)}</div>
        </div>
        <div class="td-gain"><b class="num">${range(r.lo, r.hi)}</b><small>clicks/month${r.kind === 'recovery' ? ' back' : ''}</small></div>
        <div class="td-btns">${r.page ? `<a class="btn-quiet" href="#fix?id=${encodeURIComponent(r.id)}" title="Drafted title, meta and FAQ answer from this page's searches">Draft fix</a>` : ''}<button type="button" class="btn-quiet td-done" data-td-done="${esc(r.id)}" title="Mark done today and start the 14-day before/after check">✓ Done</button></div>
      </div>`).join('')
      : `<p class="flat">${P ? 'Nothing open with clicks to gain right now. Done items move to the impact check below.' : 'Priorities are still loading.'}</p>`;
    return `<section class="db-card td"><div class="db-h"><h2>Today's ${T.N} actions <small>· ${isMoney ? 'money pages first, then ' : ''}ranked by clicks you could add</small></h2><a href="${isMoney ? '#priorities' : '#decide?s=money'}">${isMoney ? 'All priorities' : 'Tag money pages'}</a></div>${body}</section>`;
  }

  // ── Done & impact ──
  const doneList = D => G() ? G().tasks(D.site).list.filter(t => t.implDate && ['implemented', 'validated'].includes(t.status)).sort((a, b) => b.implDate.localeCompare(a.implDate) || b.updated.localeCompare(a.updated)) : [];
  function impactCard(A, D) {
    const list = doneList(D).slice(0, SHOWN);
    const body = list.length ? list.map(t => `<div class="td-imp" data-td-imp="${esc(t.id)}">
        <div class="td-ih"><div class="td-where">${t.url ? `<a href="${esc(t.url)}" target="_blank" rel="noopener">${esc(TK.pathOf(t.url))}</a>` : '<b>Whole site</b>'}${t.query ? `<span class="td-qy">“${esc(t.query)}”</span>` : ''}</div>
          <span class="td-meta">Done ${esc(fmtD(t.implDate))}${t.via === 'today' ? ` · <button type="button" class="btn-link" data-td-undo="${esc(t.id)}">Undo</button>` : ''}</span></div>
        <div class="td-ib"><p class="flat">Measuring…</p></div>
      </div>`).join('')
      : '<p class="flat">Mark an action done and Clickwise compares its 14 days before with the 14 days after.</p>';
    return `<section class="db-card td"><div class="db-h"><h2>Done &amp; impact <small>· 14 days before vs after</small></h2><a href="#tasks">All tasks</a></div>${body}</section>`;
  }

  const chg = (v, unit, better) => {
    if (v == null || !isFinite(v)) return '<span class="flat">—</span>';
    const good = better === 'down' ? v < 0 : v > 0, flat = Math.abs(v) < (unit === '%' ? 1 : 0.05);
    return `<span class="db-chip ${flat ? '' : good ? 'up' : 'dn'}">${v > 0 ? '+' : ''}${v.toFixed(unit === '%' ? 0 : 1)}${unit === 'pos' ? '' : unit === 'pts' ? ' pts' : '%'}</span>`;
  };
  function table(label, c) {
    const B = c.before, A = c.after, n = c.daysIn;
    const col = A ? `After (${n} of ${T.DAYS} days)` : 'After';
    const row = (m, b, a, ch) => `<tr><td>${m}</td><td class="r num">${b}</td><td class="r num">${a}</td><td class="r">${ch}</td></tr>`;
    return `<table class="dw-t td-t"><thead><tr><th>${esc(label)}</th><th class="r">Before (${T.DAYS} days)</th><th class="r">${col}</th><th class="r">Change</th></tr></thead><tbody>
      ${row('Clicks', fmtN(B.clicks), A ? fmtN(A.clicks) : '—', A ? chg(c.change.clicks, '%') : '')}
      ${row('Impressions', fmtN(B.impr), A ? fmtN(A.impr) : '—', A ? chg(c.change.impr, '%') : '')}
      ${row('CTR', pctf(B.impr ? B.ctr : null, 2), A ? pctf(A.impr ? A.ctr : null, 2) : '—', A ? chg(c.change.ctr, 'pts') : '')}
      ${row('Avg position', B.pos ? B.pos.toFixed(1) : '—', A && A.pos ? A.pos.toFixed(1) : '—', A ? chg(c.change.pos, 'pos', 'down') : '')}</tbody></table>`;
  }
  const VTONE = { improved: 'gain', 'maybe-improved': 'gain', declined: 'risk', 'maybe-declined': 'watch', 'no-change': '' };

  // fetches stay in the source's cache, so re-rendering the dashboard does not query Search Console again
  function measure(t, S) {
    const w = T.windows(t.implDate, S.latest);
    if (!w) return Promise.resolve({ msg: 'No date range to compare yet.' });
    if (t.url && !S.canPage) return Promise.resolve({ msg: 'An export has only whole-site daily totals. Connect Search Console to measure one page.' });
    const s = w.before.start, e = w.after ? w.after.end : w.before.end;
    const pageP = t.url ? S.pageDaily(t.url, s, e) : S.siteDaily(s, e);
    const qP = t.url && t.query && S.queryDaily ? S.queryDaily(t.url, t.query, s, e).catch(() => null) : Promise.resolve(null);
    const siteP = t.url && w.after ? S.siteDaily(s, e).catch(() => null) : Promise.resolve(null);
    return Promise.all([pageP, qP, siteP]).then(([pr, qr, sr]) => {
      const out = { w, page: T.compare(pr, w), query: qr ? T.compare(qr, w) : null };
      if (w.daysIn >= FX.MIN_AFTER) out.verdict = FX.measure({ scope: t.url ? 'page' : 'site', url: t.url, date: t.implDate }, pr, sr, S.latest, S.earliest, { window: T.DAYS });
      return out;
    });
  }
  function render(el, t, r) {
    if (r.msg) { el.innerHTML = `<p class="flat">${esc(r.msg)}</p>`; return; }
    const wait = !r.w.after ? `<p class="td-note">Search Console data arrives 2–3 days late, so the first day after ${esc(fmtD(t.implDate))} shows up around ${esc(fmtD(FX.add(t.implDate, 3)))}. The full comparison is ready on ${esc(fmtD(r.w.ready))}.</p>`
      : !r.page.complete ? `<p class="td-note">Early read: ${r.page.daysIn} of ${T.DAYS} days in. Clicks and impressions are compared as daily averages until ${esc(fmtD(r.w.ready))}.</p>` : '';
    const v = r.verdict && r.verdict.status === 'measured' ? `<span class="tag ${VTONE[r.verdict.verdict]}">${esc(FX.label(r.verdict))}${r.verdict.relative != null ? ` · ${r.verdict.relative > 0 ? '+' : ''}${r.verdict.relative.toFixed(0)}% vs the site` : ''}</span>` : '';
    el.innerHTML = `${v}${table(t.url ? 'Page' : 'Whole site', r.page)}${r.query ? table('Search “' + t.query + '” on this page', r.query) : ''}${wait}`;
  }

  function mount(A, D, root) {
    const v = root || document.getElementById('view'), g = G();
    if (!v || !g) return;
    v.querySelectorAll('[data-td-done]').forEach(b => b.addEventListener('click', () => {
      const P = g.prio(A, D), it = P && P.items.find(x => x.id === b.dataset.tdDone);
      if (!it) return;
      let t = it.task || TK.fromOpportunity(it, D, { window: T.DAYS, query: T.queryOf(it), via: 'today' });
      if (t.status === 'planned') t = TK.setStatus(t, 'progress');
      t = TK.setStatus(t, 'implemented');
      if (!t.change) t = { ...t, change: it.action || t.title };
      if (!t.query) t = { ...t, query: T.queryOf(it) };
      b.disabled = true;
      if (!g.upsert(D.site, t)) { b.disabled = false; b.textContent = 'Could not save'; return; }
      rerender();
    }));
    v.querySelectorAll('[data-td-undo]').forEach(b => b.addEventListener('click', () => {
      const { list } = g.tasks(D.site), id = b.dataset.tdUndo;
      g.saveTasks(D.site, list.filter(t => !(t.id === id && t.via === 'today')));
      rerender();
    }));
    const S = window.CW_SOURCE;
    if (!S) return;
    const byId = new Map(doneList(D).map(t => [t.id, t]));
    v.querySelectorAll('[data-td-imp]').forEach(box => {
      const t = byId.get(box.dataset.tdImp), el = box.querySelector('.td-ib');
      if (!t || !el) return;
      measure(t, S).then(r => { if (el.isConnected) render(el, t, r); }, err => { if (el.isConnected) el.innerHTML = `<p class="flat">Could not measure: ${esc(err && err.message || String(err))}</p>`; });
    });
  }

  window.CW_TODAYVIEW = { card, impactCard, mount };
})();
