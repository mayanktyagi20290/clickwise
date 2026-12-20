// Seasonal planner (#seasonal): pages and searches with a yearly peak from up to 16 months of Search Console data,
// with the date to update each page by, upcoming first (logic in seasons.js). Needs Search Console or the sample:
// an export has only one period. Nothing is stored.
(function () {
  'use strict';
  if (!window.CW_VIEWS || !window.CW_SEASONS) return;
  const { V, esc, ui } = window.CW_VIEWS;
  const CW = window.CW, X = window.CW_SEASONS, fmtN = CW.fmtN;
  const DAY = 864e5, addD = (s, n) => new Date(Date.parse(s + 'T00:00:00Z') + n * DAY).toISOString().slice(0, 10);
  const draft = (url, q) => /^https?:\/\//i.test(url || '') ? `<a class="btn-quiet" href="#fix?page=${encodeURIComponent(url)}${q ? '&q=' + encodeURIComponent(q) : ''}" title="Drafted title, meta and FAQ answer from this page's searches">Draft fix</a>` : '';
  const ST = { in: ['gain', 'In season now'], now: ['risk', 'Update now'], soon: ['watch', 'Update soon'], later: ['', 'Later'] };
  const base = u => String(u || '').replace(/[?#].*$/, '');
  // monthly impressions as small bars, the season's months coloured
  function bars(r) {
    const W = 6, G = 2, H = 26, v = r.series.map(x => x.impr || 0), hi = Math.max(...v, 1);
    const b = r.series.map((x, i) => { const h = Math.max(1, Math.round((x.impr || 0) / hi * (H - 2))), on = i >= r.a && i <= r.b; return `<rect x="${i * (W + G)}" y="${H - h}" width="${W}" height="${h}" rx="1" fill="${x.impr == null ? '#e5e7eb' : on ? '#f59e0b' : '#a5b4fc'}"><title>${X.monLabel(x.m)}${x.partial ? ' (part month)' : ''}: ${x.impr == null ? 'not in the data' : fmtN(x.impr) + ' impressions a month'}</title></rect>`; }).join('');
    return `<svg width="${r.series.length * (W + G)}" height="${H}" role="img" aria-label="Impressions by month, season in orange">${b}</svg>`;
  }

  V.seasonal = (A, D) => {
    const S = window.CW_SOURCE;
    const head = ui.head('Seasonal planner', 'Pages and searches that peak at the same time every year, with the date to update each page by so it is fresh before the rush. Upcoming seasons first. Built from up to 16 months of Search Console data.');
    if (!S || !S.history || !S.latest) return { html: head + '<section class="panel"><p class="empty">The seasonal planner needs month-by-month history, and an export only covers one period. Connect Search Console (or open the sample) to see it.</p></section>' };
    const earliest = S.kind === 'api' && S.earliest ? S.earliest : addD(S.latest, -480);
    const M = X.months(S.latest, earliest);
    const html = head + `<div id="sp-body"><section class="panel"><p class="flat">Loading ${M.length} months of pages and searches…</p></section></div>`;
    const mount = () => {
      Promise.all([S.history('page', M), S.history('query', M)]).then(([pp, qq]) => {
        const el = document.getElementById('sp-body'); if (!el) return;
        const join = l => l.map((p, i) => ({ ...M[i], rows: p.rows, trunc: p.trunc }));
        // top page per search, from the loaded query × page rows
        const pm = new Map(); (D.QP || []).forEach(r => { if (!r || !r.q) return; const o = pm.get(r.q); if (!o || r.impr > o.impr) pm.set(r.q, r); });
        const pageOf = q => { const r = pm.get(q); return r ? { p: base(r.p), path: CW.pathOf ? CW.pathOf(r.p) : r.p } : null; };
        const P = X.detect(join(pp), { latest: S.latest, dim: 'page' });
        const Q = X.detect(join(qq), { latest: S.latest, dim: 'query', isBrand: A.isBrand, pageOf });
        el.innerHTML = render(P, Q, S.latest);
        ['t-sp-p', 't-sp-q'].forEach(id => ui.drawTable(id));
      }, err => { const el = document.getElementById('sp-body'); if (el) el.innerHTML = `<section class="panel"><p class="flat">Could not load the monthly history: ${esc(err && err.message || String(err))}</p></section>`; });
    };
    return { html, mount };
  };

  function render(P, Q, latest) {
    if (!P.ready) return `<section class="panel"><p class="empty">Only ${P.months} month${P.months === 1 ? '' : 's'} of data${P.first ? ` (${X.monLabel(P.first)} to ${X.monLabel(P.last)})` : ''}. A season needs at least 6 months to show, and 12 or more to call it yearly.</p></section>`;
    const short = P.fullYear ? '' : `<p class="dc-verdict watch">Only ${P.months} months of data (${X.monLabel(P.first)} to ${X.monLabel(P.last)}), less than a full year. Peaks below are seen once, so they may not come back next year. Check again once 12 months are in.</p>`;
    const soon = P.items.filter(r => r.status === 'now' || r.status === 'soon' || (r.status === 'later' && r.days <= 183));
    const inS = P.items.filter(r => r.status === 'in');
    const strip = `<div class="strip">${ui.stat(P.months, 'months of data')}${ui.stat(fmtN(P.items.length), 'seasonal pages')}${ui.stat(fmtN(inS.length), 'in season now', inS.length ? 'gain' : '')}${ui.stat(fmtN(P.items.filter(r => r.status === 'now' || r.status === 'soon').length), 'to update in the next 60 days', 'watch')}</div>`;
    const next = soon.filter(r => r.status !== 'in').slice(0, 5);
    const cards = next.length ? `<ol class="ledger">${next.map(r => `<li><span class="rank" aria-hidden="true"></span><div><h3>${ui.urlCell(r.p, r.path)}</h3><p>${esc(r.say)}</p>${draft(r.p)}</div><div class="gain"><b>${esc(r.updateLabel)}</b><small>update by</small><br><span class="tag ${ST[r.status][0]}">${ST[r.status][1]}</span></div></li>`).join('')}</ol>` : '<p class="flat">No season starts in the next 6 months.</p>';
    const stCol = { k: 'statusN', l: 'When', f: r => `<span class="tag ${ST[r.status][0]}">${ST[r.status][1]}</span>`, csv: r => ST[r.status][1] };
    const common = [
      { k: 'season', l: 'Season', f: r => `${esc(r.season)}<br><small class="flat">peak ${esc(r.peakLabel)}</small>`, csv: r => r.season + ' (peak ' + r.peakLabel + ')' },
      { k: 'ratio', l: 'Peak vs usual', r: 1, f: r => `${r.ratio.toFixed(1)}×`, csv: r => +r.ratio.toFixed(1) },
      { k: 'series', l: 'Impressions by month', sort: false, f: bars, csv: false },
      { k: 'updateBy', l: 'Update by', r: 1, f: r => esc(r.updateLabel), csv: r => r.updateBy },
      stCol,
      { k: 'extra', l: 'Extra clicks last season', r: 1, f: r => fmtN(r.extra), csv: r => Math.round(r.extra) },
      { k: 'seen', l: 'Seen', f: r => r.seen === 'twice' ? 'Twice' : `<span class="flat" title="${P.fullYear ? 'The other year is not in the data' : 'Less than 12 months of data'}">Once</span>` }
    ];
    const ord = { in: 0, now: 1, soon: 2, later: 3 };
    P.items.concat(Q.items).forEach(r => { r.statusN = ord[r.status] * 1e4 + Math.max(0, r.days); });
    const pcols = [{ k: 'path', l: 'Page', cls: 'u', f: r => ui.urlCell(r.p, r.path) + '<br>' + draft(r.p), csv: r => r.p }].concat(common);
    const qcols = [ui.C.q].concat(common, [{ k: 'path', l: 'Page', cls: 'u', f: r => r.p ? ui.urlCell(r.p, r.path) : '<span class="flat">not in the data</span>', csv: r => r.p || '' }]);
    const stF = [{ key: 'status', label: 'When', options: Object.keys(ST).map(k => [k, ST[k][1]]), test: (r, v) => r.status === v }];
    return short + strip +
      `<section class="panel"><div class="panel-h"><h2>Coming up</h2><p>The next seasons to get ready for, from ${esc(X.fmtD(latest))}. Update the page by the start of the month before its season: Google needs a few weeks to pick up the change before searches climb.</p></div>${cards}${inS.length ? `<p class="td-note">In season now: ${inS.slice(0, 4).map(r => esc(r.path)).join(', ')}${inS.length > 4 ? ` and ${inS.length - 4} more` : ''}. Keep them accurate while people search; their date for next year is in the table.</p>` : ''}</section>
      <section class="panel"><div class="panel-h"><h2>Seasonal pages (${P.items.length})</h2><p>Pages whose impressions run at least 1.6× their usual month for up to 6 months and then fall back. Orange bars are the season. Seen twice means the same months were high in both years of data.</p></div>
        ${ui.table('t-sp-p', pcols, P.items, { sort: 'statusN', dir: 1, file: 'seasonal-pages', pageSize: 15, searchKeys: ['path', 'season'], empty: 'No page has a clear yearly peak in this data.', filters: stF })}</section>
      <section class="panel"><div class="panel-h"><h2>Seasonal searches (${Q.items.length})</h2><p>Non-brand searches with a yearly peak. A seasonal search on a page that isn't seasonal is a sign to add a section or a page for it before the season.</p></div>
        ${ui.table('t-sp-q', qcols, Q.items, { sort: 'statusN', dir: 1, file: 'seasonal-searches', pageSize: 15, searchKeys: ['q', 'path', 'season'], empty: 'No search has a clear yearly peak in this data.', filters: stF })}</section>`;
  }
})();
