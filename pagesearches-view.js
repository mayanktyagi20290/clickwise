// New and lost searches per page (#page-searches); logic in pagesearches.js. Nothing is stored.
(function () {
  'use strict';
  if (!window.CW_VIEWS || !window.CW_PAGESEARCH) return;
  const { V, esc, ui } = window.CW_VIEWS;
  const X = window.CW_PAGESEARCH, fmtN = window.CW.fmtN;
  const f1 = v => v == null ? '—' : v.toFixed(1);
  V['page-searches'] = A => {
    const S = window.CW_SOURCE;
    const head = ui.head('New & lost searches', 'Pick a page to see which searches it gained, lost or slipped on, against the period just before. Search Console data only.');
    if (!S || !S.history || !S.latest) return { html: head + '<section class="panel"><p class="empty">This needs page history. Connect Search Console (or open the sample).</p></section>' };
    const pages = A.P.slice().sort((a, b) => b.clicks - a.clicks);
    const want = new URLSearchParams(location.hash.split('?')[1] || '').get('page');
    const first = want || (pages[0] && pages[0].p) || '';
    const html = head + `<section class="panel"><p><label>Page <input id="ps-page" list="ps-list" value="${esc(first)}" style="width:min(560px,100%)"></label>
      <label>Period <select id="ps-days"><option value="28">Last 28 days</option><option value="90">Last 90 days</option></select></label>
      <button type="button" class="btn-quiet" id="ps-go">Show</button></p>
      <datalist id="ps-list">${pages.slice(0, 500).map(r => `<option value="${esc(r.p)}">`).join('')}</datalist></section><div id="ps-body"></div>`;
    const cols = [ui.C.q,
      { k: 'clicks0', l: 'Clicks before', r: 1 }, { k: 'clicks', l: 'Clicks now', r: 1 },
      { k: 'impr0', l: 'Impr. before', r: 1, f: r => fmtN(r.impr0) }, { k: 'impr', l: 'Impr. now', r: 1, f: r => fmtN(r.impr) },
      { k: 'pos0', l: 'Position before', r: 1, f: r => f1(r.pos0) }, { k: 'pos', l: 'Position now', r: 1, f: r => f1(r.pos) }];
    const panel = (id, title, note, rows, sort) => `<section class="panel"><div class="panel-h"><h2>${title} (${rows.length})</h2><p>${note}</p></div>${ui.table(id, cols, rows, { sort, file: id, pageSize: 10, empty: 'None.' })}</section>`;
    let run = 0;
    const show = () => {
      const url = document.getElementById('ps-page').value.trim(), box = document.getElementById('ps-body'); if (!url || !box) return;
      const n = ++run, R = X.ranges(S.latest, +document.getElementById('ps-days').value);
      box.innerHTML = '<section class="panel"><p class="flat">Loading searches…</p></section>';
      S.history('query', R, url).then(([a, b]) => {
        if (n !== run || !box.isConnected) return;
        const C = X.compare(a, b);
        box.innerHTML = `<section class="panel"><p class="flat">${R[1].s} to ${R[1].e}, against ${R[0].s} to ${R[0].e}. Search Console hides rare searches, so “new” and “lost” mean not reported.${C.trunc ? ' A list hit its row limit, so some searches are left out.' : ''}</p></section>`
          + panel('ps-new', 'New', 'Not there before. Check the page answers them.', C.fresh, 'impr')
          + panel('ps-lost', 'Lost', 'Shown before, not now. Consider covering them again.', C.lost, 'impr0')
          + panel('ps-drop', 'Dropped', 'Fewer clicks, or position 1 or more worse.', C.dropped, 'clicks0');
        ['ps-new', 'ps-lost', 'ps-drop'].forEach(id => ui.drawTable(id));
      }, err => { if (n === run) box.innerHTML = `<section class="panel"><p class="flat">Could not load searches: ${esc(err && err.message || String(err))}</p></section>`; });
    };
    const mount = () => {
      document.getElementById('ps-go').addEventListener('click', show);
      document.getElementById('ps-days').addEventListener('change', show);
      document.getElementById('ps-page').addEventListener('change', show);
      show();
    };
    return { html, mount };
  };
})();
