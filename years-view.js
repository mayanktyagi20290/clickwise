// Searches with a year (#years): searches that name a year, grouped by year, pages to update for a newer year, and
// next year's searches already growing (logic in years.js). Search Console data only; nothing is stored.
(function () {
  'use strict';
  if (!window.CW_VIEWS || !window.CW_YEARS) return;
  const { V, esc, ui } = window.CW_VIEWS;
  const CW = window.CW, X = window.CW_YEARS, fmtN = CW.fmtN;
  const p1 = v => v == null || !isFinite(v) ? '—' : (+v).toFixed(1);
  const chg = v => v == null ? '<span class="tag gain">New</span>' : `<span class="${v >= 0 ? 'up' : 'down'}">${v >= 0 ? '▲' : '▼'} ${Math.abs(v).toFixed(0)}%</span>`;
  const draft = (url, q) => /^https?:\/\//i.test(url || '') ? `<a class="btn-quiet" href="#fix?page=${encodeURIComponent(url)}${q ? '&q=' + encodeURIComponent(q) : ''}" title="Drafted title, meta and FAQ answer from this page's searches">Draft fix</a>` : '';
  const pageCol = { k: 'path', l: 'Page', cls: 'u', f: r => r.p ? ui.urlCell(r.p, r.path) : '<span class="flat">not in the data</span>', csv: r => r.p || '' };

  V.years = (A, D) => {
    const R = X.detect(A, D);
    const head = ui.head('Searches with a year', `Searches that name a year, like “best laptops ${R.next}”. See which pages need a newer year and which searches for ${R.next} are already growing, so you can update pages before the rush. Search Console data only.`);
    if (!R.rows.length) return { html: head + '<section class="panel"><p class="empty">No non-brand searches with a year in this data.</p></section>' };
    const nx = R.years.find(y => y.year === R.next);
    const outd = R.pages.filter(p => p.kind === 'outdated').length;
    const strip = `<div class="strip">${ui.stat(fmtN(R.totals.n), 'searches with a year')}${ui.stat(fmtN(R.totals.clicks), 'clicks')}${ui.stat(nx ? fmtN(nx.impr) : '0', `impressions for ${R.next} searches`, 'gain')}${ui.stat(fmtN(outd), 'pages showing an older year', outd ? 'risk' : '')}</div>`;
    const pcols = [
      { k: 'path', l: 'Page', cls: 'u', f: r => ui.urlCell(r.p, r.path), csv: r => r.p },
      { k: 'pageYearN', l: 'Year in address', r: 1, f: r => r.pageYear || '<span class="flat">none</span>', csv: r => r.pageYear || '' },
      { k: 'year', l: 'Year searched', r: 1 },
      { k: 'impr', l: 'Impressions for it', r: 1, f: r => fmtN(r.impr) },
      { k: 'changeN', l: 'vs before', r: 1, f: r => chg(r.change), csv: r => r.change == null ? 'new' : Math.round(r.change) },
      { k: 'fix', l: 'Fix', sort: false, f: r => `<span class="tag ${r.kind === 'outdated' ? 'risk' : 'watch'}">${r.kind === 'outdated' ? 'Older year on page' : 'Update early'}</span> ${esc(r.why)}<br><b>${esc(r.fix)}</b> ${draft(r.p, r.q)}`, csv: r => r.why + ' ' + r.fix }
    ];
    R.pages.forEach(r => { r.pageYearN = r.pageYear || 0; r.changeN = r.change == null ? 1e9 : r.change; });
    const qcols = [ui.C.q, { k: 'year', l: 'Year', r: 1 }, ui.C.clicks, ui.C.impr,
      { k: 'pImpr', l: 'Impressions before', r: 1, f: r => fmtN(r.pImpr), csv: r => Math.round(r.pImpr) },
      { k: 'changeN', l: 'Change', r: 1, f: r => chg(r.change), csv: r => r.change == null ? 'new' : Math.round(r.change) }, ui.C.ctr, ui.C.pos, pageCol];
    R.rows.forEach(r => { r.changeN = r.change == null ? 1e9 : r.change; });
    const ycols = [{ k: 'year', l: 'Year', f: r => `<b>${r.year}</b> <small class="flat">${r.when === 'next' ? 'next year' : r.when === 'this' ? 'this year' : 'past'}</small>`, csv: r => r.year },
      { k: 'n', l: 'Searches', r: 1 }, ui.C.clicks, ui.C.impr, { k: 'changeN', l: 'Impressions vs before', r: 1, f: r => chg(r.change), csv: r => r.change == null ? 'new' : Math.round(r.change) }, ui.C.ctr, ui.C.pos];
    R.years.forEach(r => { r.changeN = r.change == null ? 1e9 : r.change; });
    const past = R.years.filter(y => y.when === 'past').reduce((s, y) => s + y.impr, 0);
    const html = head + strip +
      `<section class="panel"><div class="panel-h"><h2>Pages to update (${R.pages.length})</h2><p>Pages where people search a newer year than the one in the address, then pages that already get next year's searches. Search Console has no page titles, so check the title yourself.</p></div>
        ${ui.table('t-yr-pages', pcols, R.pages, { sort: 'impr', file: 'year-pages-to-update', pageSize: 15, empty: 'No page needs a newer year right now.' })}</section>
      <section class="panel"><div class="panel-h"><h2>Next year's searches (${R.upcoming.length})</h2><p>Searches for ${R.next} and later, with impressions against the previous period. Growing ones are the pages to update first.</p></div>
        ${ui.table('t-yr-next', qcols, R.upcoming, { sort: 'impr', file: 'next-year-searches', pageSize: 15, empty: `No searches for ${R.next} yet.` })}</section>
      <section class="panel"><div class="panel-h"><h2>By year</h2>${past ? `<p>${fmtN(past)} impressions still come from past-year searches. If a page ranks for them, a year-free title can keep that traffic.</p>` : ''}</div>
        ${ui.table('t-yr-by', ycols, R.years, { sort: 'year', file: 'searches-by-year', search: false, pageSize: 10 })}</section>
      <section class="panel"><div class="panel-h"><h2>All searches with a year (${R.rows.length})</h2></div>
        ${ui.table('t-yr-all', qcols, R.rows, { sort: 'impr', file: 'searches-with-a-year', pageSize: 25, searchKeys: ['q', 'path'], filters: [{ key: 'year', label: 'Year', options: R.years.map(y => [String(y.year), String(y.year)]), test: (r, v) => String(r.year) === v }] })}</section>`;
    return { html, mount: () => ['t-yr-pages', 't-yr-next', 't-yr-by', 't-yr-all'].forEach(id => ui.drawTable(id)) };
  };
})();
